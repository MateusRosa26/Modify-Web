/**
 * Edge Function: nuvemshop-fetch-products
 * Fetches products from seller's Nuvemshop store via API.
 * Returns paginated list with already_imported flag.
 */

import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "npm:@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Content-Type": "application/json",
};

function jsonResponse(body: object, status: number) {
  return new Response(JSON.stringify(body), { status, headers: corsHeaders });
}

/** Extract localized text (pt-BR preferred) */
function localizedText(field: unknown): string {
  if (!field) return "";
  if (typeof field === "string") return field;
  if (typeof field === "object") {
    const obj = field as Record<string, string>;
    return obj.pt || obj["pt_BR"] || Object.values(obj)[0] || "";
  }
  return String(field);
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") return jsonResponse({ error: "Method not allowed" }, 405);

  try {
    // 1. Authenticate seller
    const authHeader = req.headers.get("Authorization");
    if (!authHeader) return jsonResponse({ error: "Unauthorized" }, 401);

    const supabase = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_ANON_KEY")!,
      { global: { headers: { Authorization: authHeader } } },
    );

    const { data: { user }, error: authError } = await supabase.auth.getUser();
    if (authError || !user) return jsonResponse({ error: "Unauthorized" }, 401);

    // 2. Get seller_id
    const supabaseAdmin = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
    );

    const { data: seller } = await supabaseAdmin
      .from("seller_profiles")
      .select("id")
      .eq("user_id", user.id)
      .single();

    if (!seller) return jsonResponse({ error: "Perfil de vendedor não encontrado" }, 404);

    // 3. Get integration credentials
    const encKey = Deno.env.get("TOKENS_ENCRYPTION_KEY");
    if (!encKey) return jsonResponse({ error: "Encryption key not configured" }, 500);

    const { data: integration, error: intError } = await supabaseAdmin
      .rpc("get_seller_integration", {
        p_seller_id: seller.id,
        p_platform: "nuvemshop",
        p_key: encKey,
      });

    if (intError || !integration || integration.length === 0) {
      return jsonResponse({ error: "Integração Nuvemshop não encontrada ou inativa" }, 404);
    }

    const { id: integrationId, platform_store_id: storeId, access_token: accessToken } = integration[0];

    // 4. Parse request params
    const body = await req.json().catch(() => ({}));
    const page = body.page || 1;
    const perPage = body.per_page || 200;

    // 5. Fetch products from Nuvemshop API
    const nsRes = await fetch(
      `https://api.nuvemshop.com.br/v1/${storeId}/products?page=${page}&per_page=${perPage}&published=true`,
      {
        headers: {
          "Authentication": `bearer ${accessToken}`,
          "User-Agent": "Modify (https://www.modifybr.com.br)",
          "Content-Type": "application/json",
        },
      },
    );

    if (nsRes.status === 401) {
      // Token revoked — mark integration as inactive
      await supabaseAdmin
        .from("seller_integrations")
        .update({ is_active: false, updated_at: new Date().toISOString() })
        .eq("id", integrationId);
      return jsonResponse({ error: "Token Nuvemshop expirado. Reconecte sua loja." }, 401);
    }

    if (!nsRes.ok) {
      console.error("NS API error:", nsRes.status, await nsRes.text());
      return jsonResponse({ error: "Erro ao buscar produtos da Nuvemshop" }, 502);
    }

    const totalCount = parseInt(nsRes.headers.get("x-total-count") || "0", 10);
    const rateLimitRemaining = parseInt(nsRes.headers.get("x-rate-limit-remaining") || "40", 10);
    const nsProducts = await nsRes.json() as Array<Record<string, unknown>>;

    // 6. Get already-imported product IDs
    const nsProductIds = nsProducts.map((p) => Number(p.id));
    const { data: importedRows } = await supabaseAdmin
      .from("nuvemshop_product_map")
      .select("nuvemshop_product_id")
      .eq("integration_id", integrationId)
      .in("nuvemshop_product_id", nsProductIds);

    const importedSet = new Set((importedRows || []).map((r) => r.nuvemshop_product_id));

    // 7. Normalize and return products
    const products = nsProducts.map((p) => {
      const variants = (p.variants as Array<Record<string, unknown>> || []);
      const images = (p.images as Array<Record<string, unknown>> || []);

      // Calculate stock from variants
      let totalStock = 0;
      for (const v of variants) {
        const levels = v.inventory_levels as Array<Record<string, unknown>> | undefined;
        if (levels && levels.length > 0) {
          for (const l of levels) {
            const s = l.stock;
            totalStock += (s === "" || s === null) ? 999 : Number(s) || 0;
          }
        } else {
          const s = v.stock;
          totalStock += (s === "" || s === null) ? 999 : Number(s) || 0;
        }
      }

      // Extract attributes
      const attributes = ((p.attributes as Array<Record<string, string>>) || [])
        .map((a) => localizedText(a));

      // Normalize variant values
      const normalizedVariants = variants.map((v) => ({
        id: v.id,
        values: ((v.values as Array<unknown>) || []).map((val) => localizedText(val)),
        price: String(parseFloat(String(v.price)) || parseFloat(String(v.promotional_price)) || 0),
        promotional_price: v.promotional_price,
        stock: v.stock === "" ? 999 : Number(v.stock) || 0,
        sku: v.sku || null,
        weight: v.weight ? Number(v.weight) : null,
        depth: v.depth ? Number(v.depth) : null,
        width: v.width ? Number(v.width) : null,
        height: v.height ? Number(v.height) : null,
        inventory_levels: v.inventory_levels || null,
      }));

      // Use product-level price, fallback to lowest variant price
      const productPrice = parseFloat(String(p.price)) || 0;
      const lowestVariantPrice = normalizedVariants
        .map((v) => parseFloat(v.price))
        .filter((pr) => pr > 0)
        .sort((a, b) => a - b)[0] || 0;
      const finalPrice = productPrice > 0 ? productPrice : lowestVariantPrice;

      return {
        id: Number(p.id),
        name: localizedText(p.name),
        description: localizedText(p.description),
        price: String(finalPrice),
        promotional_price: p.promotional_price ? String(p.promotional_price) : null,
        images: images.map((img) => ({
          id: img.id,
          src: img.src,
          position: img.position || 0,
        })),
        variants: normalizedVariants,
        attributes,
        brand: localizedText(p.brand),
        tags: localizedText(p.tags),
        total_stock: totalStock,
        already_imported: importedSet.has(Number(p.id)),
      };
    });

    return jsonResponse({
      products,
      total: totalCount,
      page,
      per_page: perPage,
      rate_limit_remaining: rateLimitRemaining,
    }, 200);

  } catch (error) {
    console.error("Erro em nuvemshop-fetch-products:", error);
    return jsonResponse({ error: "Erro interno" }, 500);
  }
});
