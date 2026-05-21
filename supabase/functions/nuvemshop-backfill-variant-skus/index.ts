/**
 * Edge Function: nuvemshop-backfill-variant-skus
 *
 * On-demand backfill of product_inventory.sku from Nuvemshop variants.
 * UPDATE-only, idempotente, rate-limit aware.
 *
 * Safety:
 * - Only touches `sku`, never `quantity` → trg_enqueue_ns_push has filter
 *   `OF quantity` so it won't fire → no conflict with running stock-sync cron.
 * - suppress_trigger session config is omitted: the trigger already guards
 *   itself with `OF quantity`. Adding SET LOCAL would require a single
 *   transaction wrapping all UPDATEs, which isn't feasible across many
 *   product-fetches in a long-running edge function.
 * - Per-product try/catch; failures logged but don't abort the batch.
 * - Idempotent: skips rows where current sku already matches.
 *
 * Input: { integration_id: string }  (seller_integrations.id)
 * Output: { job_id, updated, skipped, errors: [{ ns_product_id, reason }] }
 */

import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "npm:@supabase/supabase-js@2";
import { parseRateLimitHeaders, shouldPause } from "./rate-limit.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Content-Type": "application/json",
};

function jsonResponse(body: object, status: number) {
  return new Response(JSON.stringify(body), { status, headers: corsHeaders });
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") return jsonResponse({ error: "Method not allowed" }, 405);

  try {
    // 1. Auth — caller must be the seller who owns this integration
    const authHeader = req.headers.get("Authorization");
    if (!authHeader) return jsonResponse({ error: "Unauthorized" }, 401);

    const userClient = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_ANON_KEY")!,
      { global: { headers: { Authorization: authHeader } } },
    );

    const { data: { user }, error: authError } = await userClient.auth.getUser();
    if (authError || !user) return jsonResponse({ error: "Unauthorized" }, 401);

    // 2. Parse input
    const body = await req.json().catch(() => ({}));
    const { integration_id } = body as { integration_id?: string };
    if (!integration_id || typeof integration_id !== "string") {
      return jsonResponse({ error: "integration_id obrigatório" }, 400);
    }

    // 3. Verify ownership via RLS: RLS on seller_integrations allows SELECT
    //    only for the seller's own rows, so this acts as an ownership check.
    const { data: integRow, error: integErr } = await userClient
      .from("seller_integrations")
      .select("id")
      .eq("id", integration_id)
      .eq("platform", "nuvemshop")
      .eq("is_active", true)
      .single();

    if (integErr || !integRow) {
      return jsonResponse({ error: "Integração não encontrada ou não autorizada" }, 404);
    }

    // 4. Admin client — needed for: decrypting token, writing job table,
    //    and UPDATE on product_inventory (RLS is bypassed by service role).
    const adminClient = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
    );

    // 5. Decrypt NS credentials via RPC (token is pgp_sym_encrypted in DB)
    const encKey = Deno.env.get("TOKENS_ENCRYPTION_KEY");
    if (!encKey) {
      console.error("[backfill] TOKENS_ENCRYPTION_KEY not configured");
      return jsonResponse({ error: "Configuração de chave ausente" }, 500);
    }

    const { data: credsRows, error: credErr } = await adminClient.rpc(
      "get_ns_integration_credentials",
      { p_integration_id: integration_id, p_key: encKey },
    );

    if (credErr || !credsRows || (credsRows as unknown[]).length === 0) {
      console.error("[backfill] credentials lookup failed:", credErr?.message);
      return jsonResponse({ error: "Credenciais Nuvemshop indisponíveis" }, 500);
    }

    const creds = (credsRows as Array<{ platform_store_id: string; access_token: string }>)[0];
    if (!creds.access_token) {
      return jsonResponse({ error: "access_token ausente" }, 500);
    }

    // 6. Create job record (status: running)
    const { data: job, error: jobErr } = await adminClient
      .from("nuvemshop_backfill_jobs")
      .insert({
        integration_id,
        status: "running",
        started_at: new Date().toISOString(),
      })
      .select("id")
      .single();

    if (jobErr || !job) {
      console.error("[backfill] failed to create job:", jobErr?.message);
      throw jobErr ?? new Error("failed to create job");
    }

    // 7. Run the backfill
    const result = await runBackfill(adminClient, creds.platform_store_id, creds.access_token, integration_id);

    // 8. Finalize job record
    await adminClient
      .from("nuvemshop_backfill_jobs")
      .update({
        status: result.errors.length === 0 ? "done" : "error",
        updated_count: result.updated,
        skipped_count: result.skipped,
        error_count: result.errors.length,
        errors: result.errors,
        finished_at: new Date().toISOString(),
      })
      .eq("id", job.id);

    return jsonResponse({ job_id: job.id, ...result }, 200);
  } catch (err) {
    console.error("[backfill] unhandled error:", err);
    return jsonResponse({ error: String(err) }, 500);
  }
});

interface BackfillError {
  ns_product_id: number;
  reason: string;
}

interface BackfillResult {
  updated: number;
  skipped: number;
  errors: BackfillError[];
}

async function runBackfill(
  admin: ReturnType<typeof createClient>,
  storeId: string,
  accessToken: string,
  integrationId: string,
): Promise<BackfillResult> {
  // Load all variant_map rows for this integration, joined to product_map
  // to get nuvemshop_product_id. PostgREST !inner filter ensures rows with
  // no matching product_map are excluded.
  const { data: maps, error: mapsErr } = await admin
    .from("nuvemshop_variant_map")
    .select(`
      nuvemshop_variant_id,
      modify_inventory_id,
      product_map_id,
      nuvemshop_product_map!inner(nuvemshop_product_id, integration_id)
    `)
    .eq("nuvemshop_product_map.integration_id", integrationId);

  if (mapsErr) throw mapsErr;
  if (!maps || maps.length === 0) {
    return { updated: 0, skipped: 0, errors: [] };
  }

  // Group variant rows by NS product ID to minimise API calls (1 call per product)
  const byProduct = new Map<number, Array<{ nsVariantId: number; invId: string }>>();
  for (const m of maps as Array<{
    nuvemshop_variant_id: number;
    modify_inventory_id: string;
    nuvemshop_product_map: { nuvemshop_product_id: number };
  }>) {
    const pid = m.nuvemshop_product_map.nuvemshop_product_id;
    const arr = byProduct.get(pid) ?? [];
    arr.push({ nsVariantId: m.nuvemshop_variant_id, invId: m.modify_inventory_id });
    byProduct.set(pid, arr);
  }

  let updated = 0;
  let skipped = 0;
  const errors: BackfillError[] = [];

  for (const [nsProductId, variants] of byProduct) {
    try {
      // Fetch product (includes embedded variants[] with sku field)
      const resp = await fetch(
        `https://api.nuvemshop.com.br/v1/${storeId}/products/${nsProductId}`,
        {
          headers: {
            "Authentication": `bearer ${accessToken}`,
            "User-Agent": "Modify (contato@modifybr.com.br)",
          },
        },
      );

      // Respect rate-limit: pause if remaining bucket is nearly empty
      const rateLimitInfo = parseRateLimitHeaders(resp.headers);
      if (rateLimitInfo && shouldPause(rateLimitInfo)) {
        const waitMs = rateLimitInfo.resetMs > 0 ? Math.max(0, rateLimitInfo.resetMs - Date.now()) + 100 : 1000;
        await new Promise((r) => setTimeout(r, Math.min(waitMs, 5000)));
      }

      if (resp.status === 401) {
        // Token revoked — mark integration inactive and abort
        await admin
          .from("seller_integrations")
          .update({ is_active: false, updated_at: new Date().toISOString() })
          .eq("id", integrationId);
        errors.push({ ns_product_id: nsProductId, reason: "token_revoked — integration desativada" });
        break;
      }

      if (!resp.ok) {
        errors.push({ ns_product_id: nsProductId, reason: `HTTP ${resp.status}` });
        continue;
      }

      const product = await resp.json() as { variants?: Array<{ id: number; sku?: string | null }> };

      // Build sku lookup keyed by NS variant id
      const skuByVariant = new Map<number, string | null>(
        (product.variants ?? []).map((v) => [
          v.id,
          typeof v.sku === "string" && v.sku.trim() !== "" ? v.sku.trim() : null,
        ]),
      );

      // Batch SELECT: fetch all current SKUs for this product's variants in one
      // query (1 SELECT per NS product instead of 1 per variant — eliminates N+1).
      const invIds = variants.map((v) => v.invId);
      const { data: currentRows, error: batchReadErr } = await admin
        .from("product_inventory")
        .select("id, sku")
        .in("id", invIds);

      if (batchReadErr) {
        errors.push({ ns_product_id: nsProductId, reason: `batch_select failed: ${batchReadErr.message}` });
        continue;
      }

      const currentSkuMap = new Map<string, string | null>(
        (currentRows ?? []).map((r: { id: string; sku: string | null }) => [r.id, r.sku]),
      );

      for (const { nsVariantId, invId } of variants) {
        const newSku = skuByVariant.has(nsVariantId) ? skuByVariant.get(nsVariantId)! : null;

        if (!currentSkuMap.has(invId)) {
          errors.push({ ns_product_id: nsProductId, reason: `inventory ${invId} não encontrado` });
          continue;
        }

        if (currentSkuMap.get(invId) === newSku) {
          skipped++;
          continue;
        }

        const { error: updErr } = await admin
          .from("product_inventory")
          .update({ sku: newSku, updated_at: new Date().toISOString() })
          .eq("id", invId);

        if (updErr) {
          errors.push({ ns_product_id: nsProductId, reason: updErr.message });
        } else {
          updated++;
        }
      }
    } catch (e) {
      errors.push({ ns_product_id: nsProductId, reason: String(e) });
    }
  }

  return { updated, skipped, errors };
}
