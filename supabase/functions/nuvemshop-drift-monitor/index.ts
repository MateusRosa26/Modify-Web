// nuvemshop-drift-monitor — invocado por pg_cron diariamente às 04:00 UTC.
// Para cada integração com sync_enabled=true, amostra 20 variantes mais
// recentemente sincronizadas, busca estoque atual na NS e compara com
// product_inventory.quantity. Se >= DRIFT_THRESHOLD_PCT divergem, insere
// alerta em nuvemshop_drift_alerts.

// @ts-expect-error Deno-only npm specifier
import { createClient } from 'npm:@supabase/supabase-js@2';

declare const Deno: { env: { get(key: string): string | undefined }; serve: (handler: (req: Request) => Response | Promise<Response>) => void };

const SAMPLE_SIZE = 20;
const DRIFT_THRESHOLD_PCT = 5;
const NS_API_BASE = 'https://api.nuvemshop.com.br/v1';
const USER_AGENT = 'Modify (contato@modifybr.com.br)';

const supabase = createClient(
  Deno.env.get('SUPABASE_URL')!,
  Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!,
);

const TOKENS_ENCRYPTION_KEY = Deno.env.get('TOKENS_ENCRYPTION_KEY')!;

interface NsCredentials {
  platform_store_id: string;
  access_token: string;
  is_active: boolean;
  sync_enabled: boolean;
}

interface DriftDetail {
  variant_map_id: string;
  ns_variant_id: number;
  ns_stock: number;
  modify_quantity: number;
}

Deno.serve(async () => {
  const { data: integrations, error: intErr } = await supabase
    .from('seller_integrations')
    .select('id')
    .eq('platform', 'nuvemshop')
    .eq('is_active', true)
    .eq('sync_enabled', true);

  if (intErr) {
    console.error(JSON.stringify({ event: 'integration_fetch_failed', error: intErr.message }));
    return new Response(JSON.stringify({ error: intErr.message }), {
      status: 500,
      headers: { 'Content-Type': 'application/json' },
    });
  }

  const summary = {
    integrations_checked: 0,
    alerts_created: 0,
    integrations_skipped: 0,
  };

  for (const integ of integrations ?? []) {
    summary.integrations_checked++;

    const { data: credsRow, error: credErr } = await supabase.rpc('get_ns_integration_credentials', {
      p_integration_id: integ.id,
      p_key: TOKENS_ENCRYPTION_KEY,
    });
    if (credErr || !credsRow || (credsRow as NsCredentials[]).length === 0) {
      summary.integrations_skipped++;
      continue;
    }
    const creds = (credsRow as NsCredentials[])[0];
    if (!creds.access_token) {
      summary.integrations_skipped++;
      continue;
    }

    const { data: variants } = await supabase
      .from('nuvemshop_variant_map')
      .select(`
        id,
        nuvemshop_variant_id,
        is_unlimited_stock,
        product_map:nuvemshop_product_map!inner(integration_id, nuvemshop_product_id),
        inventory:product_inventory!inner(quantity)
      `)
      .eq('product_map.integration_id', integ.id)
      .order('updated_at', { ascending: false })
      .limit(SAMPLE_SIZE);

    if (!variants || variants.length === 0) continue;

    let drifts = 0;
    let actuallySampled = 0;
    const details: DriftDetail[] = [];

    for (const v of variants) {
      if (v.is_unlimited_stock) continue;

      // eslint-disable-next-line @typescript-eslint/no-explicit-any -- deno-lint-ignore no-explicit-any
      const pm = v.product_map as any;
      const productId = Array.isArray(pm) ? pm[0]?.nuvemshop_product_id : pm?.nuvemshop_product_id;
      if (!productId) continue;

      const res = await fetch(
        `${NS_API_BASE}/${creds.platform_store_id}/products/${productId}/variants/${v.nuvemshop_variant_id}`,
        {
          headers: {
            'Authentication': `bearer ${creds.access_token}`,
            'User-Agent': USER_AGENT,
          },
        },
      );

      if (!res.ok) {
        console.warn(JSON.stringify({
          event: 'drift_variant_fetch_failed',
          integration_id: integ.id,
          variant_map_id: v.id,
          status: res.status,
        }));
        continue;
      }

      // eslint-disable-next-line @typescript-eslint/no-explicit-any -- deno-lint-ignore no-explicit-any
      const variant = await res.json() as any;
      const stockRaw = variant.stock;
      if (stockRaw === '' || stockRaw === null || stockRaw === undefined) continue;
      const nsStock = Number(stockRaw);
      if (!Number.isFinite(nsStock)) continue;

      // eslint-disable-next-line @typescript-eslint/no-explicit-any -- deno-lint-ignore no-explicit-any
      const inv = v.inventory as any;
      const modifyQty = Array.isArray(inv) ? inv[0]?.quantity : inv?.quantity;
      if (typeof modifyQty !== 'number') continue;

      actuallySampled++;
      if (Math.abs(nsStock - modifyQty) > 0) {
        drifts++;
        details.push({
          variant_map_id: v.id,
          ns_variant_id: v.nuvemshop_variant_id,
          ns_stock: nsStock,
          modify_quantity: modifyQty,
        });
      }
    }

    if (actuallySampled === 0) continue;
    const pct = (drifts / actuallySampled) * 100;

    if (pct >= DRIFT_THRESHOLD_PCT) {
      const { error: alertErr } = await supabase.from('nuvemshop_drift_alerts').insert({
        integration_id: integ.id,
        variants_sampled: actuallySampled,
        variants_with_drift: drifts,
        drift_percentage: pct,
        details,
      });
      if (alertErr) {
        console.error(JSON.stringify({
          event: 'drift_alert_insert_failed',
          integration_id: integ.id,
          error: alertErr.message,
        }));
      } else {
        summary.alerts_created++;
      }
    }

    console.log(JSON.stringify({
      event: 'drift_check_done',
      integration_id: integ.id,
      sampled: actuallySampled,
      drifts,
      pct,
    }));
  }

  return new Response(JSON.stringify(summary), {
    status: 200,
    headers: { 'Content-Type': 'application/json' },
  });
});
