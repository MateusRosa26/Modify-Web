// nuvemshop-save-variant-mapping — chamado pelo painel seller (modal
// "Reconectar variantes"). Persiste mappings escolhidos pelo seller para
// um produto que estava unmappable e marca sync_status='ok'.

// @ts-expect-error Deno-only npm specifier
import { createClient } from 'npm:@supabase/supabase-js@2';

declare const Deno: { env: { get(key: string): string | undefined }; serve: (handler: (req: Request) => Response | Promise<Response>) => void };

const SUPABASE_URL = Deno.env.get('SUPABASE_URL')!;
const SUPABASE_ANON_KEY = Deno.env.get('SUPABASE_ANON_KEY')!;
const SERVICE_ROLE = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;

const supabaseAdmin = createClient(SUPABASE_URL, SERVICE_ROLE);

interface MappingItem {
  ns_variant_id: number;
  modify_inventory_id: string;
  raw_color_value: string | null;
  raw_size_value: string | null;
  is_unlimited_stock?: boolean;
}

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

Deno.serve(async (req) => {
  if (req.method !== 'POST') return jsonResponse({ error: 'method_not_allowed' }, 405);

  const auth = req.headers.get('authorization');
  if (!auth) return jsonResponse({ error: 'unauthenticated' }, 401);

  const userClient = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
    global: { headers: { Authorization: auth } },
  });
  const { data: userData } = await userClient.auth.getUser();
  if (!userData?.user) return jsonResponse({ error: 'unauthenticated' }, 401);
  const userId = userData.user.id;

  let body: { product_map_id?: string; mappings?: MappingItem[] };
  try {
    body = await req.json();
  } catch {
    return jsonResponse({ error: 'invalid_json' }, 400);
  }

  const { product_map_id, mappings } = body;
  if (!product_map_id || !Array.isArray(mappings)) {
    return jsonResponse({ error: 'missing_fields' }, 400);
  }
  if (mappings.length === 0) {
    return jsonResponse({ error: 'empty_mappings' }, 400);
  }

  // Ownership: product_map_id → integration → seller → user_id.
  const { data: pm, error: pmErr } = await supabaseAdmin
    .from('nuvemshop_product_map')
    .select(`
      id,
      integration:seller_integrations!inner(
        id,
        seller:seller_profiles!inner(user_id)
      )
    `)
    .eq('id', product_map_id)
    .maybeSingle();

  if (pmErr) {
    console.error(JSON.stringify({ event: 'pm_lookup_failed', error: pmErr.message }));
    return jsonResponse({ error: 'internal' }, 500);
  }
  if (!pm) return jsonResponse({ error: 'product_map_not_found' }, 404);

  // eslint-disable-next-line @typescript-eslint/no-explicit-any -- deno-lint-ignore no-explicit-any
  const integration = pm.integration as any;
   
  const seller = Array.isArray(integration) ? integration[0]?.seller : integration?.seller;
  const ownerUserId = Array.isArray(seller) ? seller[0]?.user_id : seller?.user_id;

  if (ownerUserId !== userId) {
    return jsonResponse({ error: 'forbidden' }, 403);
  }

  // Sanity: cada modify_inventory_id deve pertencer ao mesmo product que o
  // product_map aponta. Se um seller tentar mapear inventory de outro produto
  // (ou de outro seller), o INSERT em nuvemshop_variant_map vai falhar pelo
  // FK ON DELETE CASCADE da migration 5, mas validamos antes pra erro mais
  // amigável.
  const inventoryIds = mappings.map((m) => m.modify_inventory_id);
  const { data: invRows, error: invErr } = await supabaseAdmin
    .from('product_inventory')
    .select('id, product_id')
    .in('id', inventoryIds);
  if (invErr) {
    console.error(JSON.stringify({ event: 'inv_lookup_failed', error: invErr.message }));
    return jsonResponse({ error: 'internal' }, 500);
  }

  const { data: pmDetail } = await supabaseAdmin
    .from('nuvemshop_product_map')
    .select('modify_product_id')
    .eq('id', product_map_id)
    .single();

  if (!pmDetail) return jsonResponse({ error: 'product_map_not_found' }, 404);
  const expectedProductId = pmDetail.modify_product_id;

  const wrongProductIds = (invRows ?? [])
    .filter((r) => r.product_id !== expectedProductId)
    .map((r) => r.id);
  if (wrongProductIds.length > 0) {
    return jsonResponse({
      error: 'inventory_mismatch',
      message: 'Algumas inventory rows não pertencem ao produto deste mapping',
      wrong_inventory_ids: wrongProductIds,
    }, 400);
  }

  // Upsert por (product_map_id, ns_variant_id). UNIQUE existe.
  const rows = mappings.map((m) => ({
    product_map_id,
    modify_inventory_id: m.modify_inventory_id,
    nuvemshop_variant_id: m.ns_variant_id,
    raw_color_value: m.raw_color_value,
    raw_size_value: m.raw_size_value,
    is_unlimited_stock: m.is_unlimited_stock ?? false,
  }));

  const { error: upsertErr } = await supabaseAdmin
    .from('nuvemshop_variant_map')
    .upsert(rows, { onConflict: 'product_map_id,nuvemshop_variant_id' });

  if (upsertErr) {
    console.error(JSON.stringify({ event: 'variant_map_upsert_failed', error: upsertErr.message }));
    return jsonResponse({ error: 'internal', detail: upsertErr.message }, 500);
  }

  // Marca product como ok para parar de aparecer em UnmappableProductsList.
  await supabaseAdmin
    .from('nuvemshop_product_map')
    .update({ sync_status: 'ok' })
    .eq('id', product_map_id);

  console.log(JSON.stringify({
    event: 'variant_mappings_saved',
    user_id: userId,
    product_map_id,
    count: rows.length,
  }));

  return jsonResponse({ saved: rows.length });
});
