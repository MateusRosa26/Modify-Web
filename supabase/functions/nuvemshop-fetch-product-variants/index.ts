// nuvemshop-fetch-product-variants — chamado pelo ReconnectVariantModal
// (UI seller). Para um product_map_id, retorna:
// - ns_variants: variantes da NS (id, values, stock)
// - inventory: rows de product_inventory do produto Modify mapeado
//
// Garantia de ownership: product_map → integration → seller → user_id == auth.uid().

// @ts-expect-error Deno-only npm specifier
import { createClient } from 'npm:@supabase/supabase-js@2';

declare const Deno: { env: { get(key: string): string | undefined }; serve: (handler: (req: Request) => Response | Promise<Response>) => void };

const SUPABASE_URL = Deno.env.get('SUPABASE_URL')!;
const SUPABASE_ANON_KEY = Deno.env.get('SUPABASE_ANON_KEY')!;
const SERVICE_ROLE = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
const TOKENS_ENCRYPTION_KEY = Deno.env.get('TOKENS_ENCRYPTION_KEY')!;

const NS_API_BASE = 'https://api.nuvemshop.com.br/v1';
const USER_AGENT = 'Modify (contato@modifybr.com.br)';

const supabaseAdmin = createClient(SUPABASE_URL, SERVICE_ROLE);

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

Deno.serve(async (req) => {
  if (req.method !== 'GET') return jsonResponse({ error: 'method_not_allowed' }, 405);

  const auth = req.headers.get('authorization');
  if (!auth) return jsonResponse({ error: 'unauthenticated' }, 401);

  const userClient = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
    global: { headers: { Authorization: auth } },
  });
  const { data: userData } = await userClient.auth.getUser();
  if (!userData?.user) return jsonResponse({ error: 'unauthenticated' }, 401);
  const userId = userData.user.id;

  const url = new URL(req.url);
  const productMapId = url.searchParams.get('product_map_id');
  if (!productMapId) return jsonResponse({ error: 'missing_product_map_id' }, 400);

  const { data: pm, error: pmErr } = await supabaseAdmin
    .from('nuvemshop_product_map')
    .select(`
      id,
      modify_product_id,
      nuvemshop_product_id,
      integration_id,
      integration:seller_integrations!inner(
        id,
        seller:seller_profiles!inner(user_id)
      )
    `)
    .eq('id', productMapId)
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
  if (ownerUserId !== userId) return jsonResponse({ error: 'forbidden' }, 403);

  const { data: credsRow, error: credErr } = await supabaseAdmin.rpc(
    'get_ns_integration_credentials',
    {
      p_integration_id: pm.integration_id,
      p_key: TOKENS_ENCRYPTION_KEY,
    },
  );
  if (credErr || !credsRow || (credsRow as Array<{ access_token: string }>).length === 0) {
    return jsonResponse({ error: 'credentials_unavailable' }, 500);
  }
  const creds = (credsRow as Array<{
    platform_store_id: string;
    access_token: string;
  }>)[0];
  if (!creds.access_token) {
    return jsonResponse({ error: 'access_token_missing' }, 500);
  }

  const nsRes = await fetch(
    `${NS_API_BASE}/${creds.platform_store_id}/products/${pm.nuvemshop_product_id}`,
    {
      headers: {
        'Authentication': `bearer ${creds.access_token}`,
        'User-Agent': USER_AGENT,
      },
    },
  );

  if (!nsRes.ok) {
    const text = await nsRes.text().catch(() => '');
    console.error(JSON.stringify({
      event: 'ns_product_fetch_failed',
      status: nsRes.status,
      body: text.slice(0, 200),
    }));
    return jsonResponse({ error: `ns_api_error_${nsRes.status}` }, 502);
  }

  // eslint-disable-next-line @typescript-eslint/no-explicit-any -- deno-lint-ignore no-explicit-any
  const product = await nsRes.json() as { variants?: any[] };

  const { data: invRows, error: invErr } = await supabaseAdmin
    .from('product_inventory')
    .select('id, size_name, color_name, quantity')
    .eq('product_id', pm.modify_product_id);

  if (invErr) {
    console.error(JSON.stringify({ event: 'inventory_lookup_failed', error: invErr.message }));
    return jsonResponse({ error: 'internal' }, 500);
  }

  return jsonResponse({
    ns_variants: (product.variants ?? []).map((v) => ({
      id: v.id,
      values: v.values ?? [],
      stock: v.stock,
    })),
    inventory: invRows ?? [],
  });
});
