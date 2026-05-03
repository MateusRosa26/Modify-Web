// nuvemshop-sync-worker — process-job module.
// Despacho por job_type. Tasks 20-23 implementam cada handler.

// @ts-expect-error Deno-only npm specifier
import { createClient } from 'npm:@supabase/supabase-js@2';
import { calculateBackoffMs } from './backoff.ts';

declare const Deno: { env: { get(key: string): string | undefined } };

const supabaseAdmin = createClient(
  Deno.env.get('SUPABASE_URL')!,
  Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!,
);

const TOKENS_ENCRYPTION_KEY = Deno.env.get('TOKENS_ENCRYPTION_KEY')!;
const NS_API_BASE = 'https://api.nuvemshop.com.br/v1';
const USER_AGENT = 'Modify (contato@modifybr.com.br)';

export interface Job {
  id: string;
  integration_id: string;
  job_type: 'push_stock_to_ns' | 'pull_stock_from_ns' | 'reconcile_stock_from_ns' | 'backfill_then_push';
  payload: Record<string, unknown>;
  attempts: number;
  max_attempts: number;
}

interface NsCredentials {
  platform_store_id: string;
  access_token: string;
  is_active: boolean;
  sync_enabled: boolean;
}

export async function processJob(job: Job): Promise<void> {
  try {
    switch (job.job_type) {
      case 'push_stock_to_ns':
        await processPush(job);
        break;
      case 'pull_stock_from_ns':
        await processPull(job);
        break;
      case 'reconcile_stock_from_ns':
        await processReconcile(job);
        break;
      case 'backfill_then_push':
        await processBackfillThenPush(job);
        break;
    }
    await supabaseAdmin
      .from('nuvemshop_sync_queue')
      .update({
        status: 'completed',
        completed_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      })
      .eq('id', job.id);
  } catch (e) {
    await markFailed(job, (e as Error).message);
  }
}

async function markFailed(job: Job, errorMsg: string): Promise<void> {
  const isLastAttempt = job.attempts >= job.max_attempts;
  const backoffMs = calculateBackoffMs(job.attempts);
  const nextAttempt = new Date(Date.now() + backoffMs).toISOString();
  await supabaseAdmin
    .from('nuvemshop_sync_queue')
    .update({
      status: isLastAttempt ? 'failed' : 'pending',
      next_attempt_at: nextAttempt,
      last_error: errorMsg,
      updated_at: new Date().toISOString(),
    })
    .eq('id', job.id);
  console.error(JSON.stringify({
    event: 'job_failed',
    job_id: job.id,
    job_type: job.job_type,
    attempts: job.attempts,
    is_last: isLastAttempt,
    error: errorMsg,
  }));
}

async function loadCredentials(integrationId: string): Promise<NsCredentials> {
  const { data, error } = await supabaseAdmin.rpc('get_ns_integration_credentials', {
    p_integration_id: integrationId,
    p_key: TOKENS_ENCRYPTION_KEY,
  });
  if (error) throw new Error(`credentials_rpc_failed: ${error.message}`);
  const row = (data as NsCredentials[] | null)?.[0];
  if (!row) throw new Error('integration_not_found');
  if (!row.is_active) throw new Error('integration_inactive');
  if (!row.access_token) throw new Error('access_token_missing');
  return row;
}

async function persistRateLimit(integrationId: string, headers: Headers): Promise<void> {
  const limit = headers.get('x-rate-limit-limit');
  const remaining = headers.get('x-rate-limit-remaining');
  const reset = headers.get('x-rate-limit-reset');
  if (!limit || !remaining || !reset) return;
  await supabaseAdmin.from('nuvemshop_rate_limit_state').upsert({
    integration_id: integrationId,
    remaining: Number(remaining),
    reset_at: new Date(Date.now() + Number(reset)).toISOString(),
    updated_at: new Date().toISOString(),
  });
}

// =====================================================================
// processPush: empurra Modify.product_inventory.quantity → NS variant.stock
// =====================================================================
async function processPush(job: Job): Promise<void> {
  const { variant_map_id, inventory_id } = job.payload as {
    variant_map_id?: string;
    inventory_id?: string;
  };

  if (!variant_map_id) {
    throw new Error('payload_missing_variant_map_id');
  }

  // Carregar variant_map + product_map + inventory (joined).
  const { data: vmRow, error: vmErr } = await supabaseAdmin
    .from('nuvemshop_variant_map')
    .select(`
      id,
      nuvemshop_variant_id,
      last_synced_quantity,
      is_unlimited_stock,
      product_map:nuvemshop_product_map!inner(nuvemshop_product_id),
      inventory:product_inventory!inner(quantity)
    `)
    .eq('id', variant_map_id)
    .maybeSingle();

  if (vmErr) throw new Error(`variant_map_lookup_failed: ${vmErr.message}`);
  if (!vmRow) throw new Error('variant_map_not_found');

  // NS estoque infinito → não empurra (push só faz sentido com numero finito).
  if (vmRow.is_unlimited_stock) {
    console.log(JSON.stringify({
      event: 'push_skip_unlimited',
      job_id: job.id,
      variant_map_id,
    }));
    return;
  }

  // deno-lint-ignore no-explicit-any
  const inv = vmRow.inventory as any;
  // deno-lint-ignore no-explicit-any
  const pm = vmRow.product_map as any;
  const newQty = Array.isArray(inv) ? inv[0]?.quantity : inv?.quantity;
  const productId = Array.isArray(pm) ? pm[0]?.nuvemshop_product_id : pm?.nuvemshop_product_id;

  if (typeof newQty !== 'number') throw new Error('inventory_quantity_missing');
  if (!productId) throw new Error('ns_product_id_missing');

  // Anti-loop: se já está sincronizado, completa sem fazer nada.
  if (newQty === vmRow.last_synced_quantity) {
    console.log(JSON.stringify({
      event: 'push_skip_already_synced',
      job_id: job.id,
      variant_map_id,
      qty: newQty,
    }));
    return;
  }

  const creds = await loadCredentials(job.integration_id);
  if (!creds.sync_enabled) throw new Error('sync_disabled_for_integration');

  // PUT /products/{product_id}/variants/{variant_id} com {stock} legacy.
  // Validação empírica do PATCH bulk fica em Task 35; Por ora, single-call.
  const url = `${NS_API_BASE}/${creds.platform_store_id}/products/${productId}/variants/${vmRow.nuvemshop_variant_id}`;
  const res = await fetch(url, {
    method: 'PUT',
    headers: {
      'Authentication': `bearer ${creds.access_token}`,
      'Content-Type': 'application/json',
      'User-Agent': USER_AGENT,
    },
    body: JSON.stringify({ stock: newQty }),
  });

  await persistRateLimit(job.integration_id, res.headers);

  if (res.status === 401) throw new Error('ns_token_expired');
  if (res.status === 404) throw new Error('ns_variant_not_found');
  if (res.status === 429) throw new Error('ns_rate_limited');
  if (!res.ok) {
    const text = await res.text().catch(() => '');
    throw new Error(`ns_api_error_${res.status}:${text.slice(0, 200)}`);
  }

  // Sucesso: marca last_synced_quantity para fechar o ciclo anti-loop.
  const { error: updErr } = await supabaseAdmin
    .from('nuvemshop_variant_map')
    .update({
      last_synced_quantity: newQty,
      updated_at: new Date().toISOString(),
    })
    .eq('id', variant_map_id);

  if (updErr) {
    // Push foi pra NS mas falhou em persistir last_synced. Próximo tick ainda
    // vai tentar de novo — é idempotente porque NS aceita o mesmo stock.
    console.error(JSON.stringify({
      event: 'last_synced_update_failed',
      job_id: job.id,
      error: updErr.message,
    }));
  }

  console.log(JSON.stringify({
    event: 'push_ok',
    job_id: job.id,
    variant_map_id,
    inventory_id,
    qty: newQty,
  }));
}

// =====================================================================
// Handlers ainda não implementados — Tasks 21-23.
// =====================================================================
// =====================================================================
// processPull: NS notifica order/paid → decrementa Modify.quantity dos itens
// daquela order. Usa decrement_inventory_with_suppress pra evitar push echo.
// =====================================================================
async function processPull(job: Job): Promise<void> {
  const { ns_order_id } = job.payload as { ns_order_id?: number };
  if (!ns_order_id) throw new Error('payload_missing_ns_order_id');

  const creds = await loadCredentials(job.integration_id);
  if (!creds.sync_enabled) throw new Error('sync_disabled_for_integration');

  const orderRes = await fetch(
    `${NS_API_BASE}/${creds.platform_store_id}/orders/${ns_order_id}`,
    {
      headers: {
        'Authentication': `bearer ${creds.access_token}`,
        'User-Agent': USER_AGENT,
      },
    },
  );

  await persistRateLimit(job.integration_id, orderRes.headers);

  if (orderRes.status === 401) throw new Error('ns_token_expired');
  if (orderRes.status === 404) throw new Error('ns_order_not_found');
  if (orderRes.status === 429) throw new Error('ns_rate_limited');
  if (!orderRes.ok) {
    const text = await orderRes.text().catch(() => '');
    throw new Error(`ns_order_fetch_${orderRes.status}:${text.slice(0, 200)}`);
  }

  // deno-lint-ignore no-explicit-any
  const order = await orderRes.json() as { products?: any[]; payment_status?: string };
  const items = order.products ?? [];
  let decrementedCount = 0;
  const skipped: number[] = [];

  for (const item of items) {
    const variantId = item.variant_id;
    const qty = Number(item.quantity);
    if (!variantId || !Number.isFinite(qty) || qty <= 0) continue;

    const { data: vm } = await supabaseAdmin
      .from('nuvemshop_variant_map')
      .select('id, modify_inventory_id, product_map_id')
      .eq('nuvemshop_variant_id', variantId)
      .maybeSingle();

    if (!vm) {
      skipped.push(variantId);
      continue;
    }

    const { error: rpcErr } = await supabaseAdmin.rpc('decrement_inventory_with_suppress', {
      p_inventory_id: vm.modify_inventory_id,
      p_quantity: qty,
    });

    if (rpcErr) {
      throw new Error(`decrement_rpc_failed: ${rpcErr.message}`);
    }

    decrementedCount++;
  }

  // Snapshot do estado pra futuro diff em refund (Task 22).
  await supabaseAdmin.from('nuvemshop_order_snapshots').upsert({
    integration_id: job.integration_id,
    nuvemshop_order_id: ns_order_id,
    payment_status: order.payment_status ?? null,
    items_snapshot: items.map((p) => ({
      variant_id: p.variant_id,
      quantity: Number(p.quantity) || 0,
      refunded_quantity: Number(p.quantity_refunded) || 0,
    })),
    last_synced_at: new Date().toISOString(),
  });

  console.log(JSON.stringify({
    event: 'pull_ok',
    job_id: job.id,
    ns_order_id,
    items_total: items.length,
    decremented: decrementedCount,
    skipped_no_map: skipped.length,
  }));
}
// =====================================================================
// processReconcile: order/cancelled, order/voided ou order/updated → re-busca
// estado autoritativo de cada variante envolvida e seta absoluto via
// set_inventory_with_suppress. NS é a fonte da verdade pós-cancel/refund
// porque o cliente cancelou o pedido lá.
// =====================================================================
async function processReconcile(job: Job): Promise<void> {
  const { ns_order_id } = job.payload as { ns_order_id?: number };
  if (!ns_order_id) throw new Error('payload_missing_ns_order_id');

  const creds = await loadCredentials(job.integration_id);
  if (!creds.sync_enabled) throw new Error('sync_disabled_for_integration');

  // 1. GET /orders/{id} para descobrir quais items foram afetados.
  const orderRes = await fetch(
    `${NS_API_BASE}/${creds.platform_store_id}/orders/${ns_order_id}`,
    {
      headers: {
        'Authentication': `bearer ${creds.access_token}`,
        'User-Agent': USER_AGENT,
      },
    },
  );

  await persistRateLimit(job.integration_id, orderRes.headers);

  if (orderRes.status === 401) throw new Error('ns_token_expired');
  if (orderRes.status === 404) throw new Error('ns_order_not_found');
  if (orderRes.status === 429) throw new Error('ns_rate_limited');
  if (!orderRes.ok) {
    const text = await orderRes.text().catch(() => '');
    throw new Error(`ns_order_fetch_${orderRes.status}:${text.slice(0, 200)}`);
  }

  // deno-lint-ignore no-explicit-any
  const order = await orderRes.json() as { products?: any[]; payment_status?: string };
  const items = order.products ?? [];
  let reconciled = 0;
  let unlimitedSkipped = 0;
  const skipped: number[] = [];

  // 2. Para cada item, GET autoritativo da variante e set absoluto.
  for (const item of items) {
    const variantId = item.variant_id;
    const productId = item.product_id;
    if (!variantId || !productId) continue;

    const { data: vm } = await supabaseAdmin
      .from('nuvemshop_variant_map')
      .select('id, modify_inventory_id')
      .eq('nuvemshop_variant_id', variantId)
      .maybeSingle();

    if (!vm) {
      skipped.push(variantId);
      continue;
    }

    const varRes = await fetch(
      `${NS_API_BASE}/${creds.platform_store_id}/products/${productId}/variants/${variantId}`,
      {
        headers: {
          'Authentication': `bearer ${creds.access_token}`,
          'User-Agent': USER_AGENT,
        },
      },
    );
    await persistRateLimit(job.integration_id, varRes.headers);

    if (varRes.status === 401) throw new Error('ns_token_expired');
    if (varRes.status === 429) throw new Error('ns_rate_limited');
    if (!varRes.ok) {
      // 404/5xx num único item não derruba a reconciliação inteira;
      // log e segue. Próximo tick pega via stale-recovery se job não
      // completar.
      console.error(JSON.stringify({
        event: 'reconcile_variant_fetch_failed',
        job_id: job.id,
        variant_id: variantId,
        status: varRes.status,
      }));
      continue;
    }

    // deno-lint-ignore no-explicit-any
    const variant = await varRes.json() as any;
    const stockRaw = variant.stock;
    // NS retorna "" para estoque infinito.
    if (stockRaw === '' || stockRaw === null || stockRaw === undefined) {
      unlimitedSkipped++;
      continue;
    }
    const nsStock = Number(stockRaw);
    if (!Number.isFinite(nsStock)) continue;

    const { error: rpcErr } = await supabaseAdmin.rpc('set_inventory_with_suppress', {
      p_inventory_id: vm.modify_inventory_id,
      p_new_quantity: nsStock,
      p_reason: 'ns_reconcile',
    });

    if (rpcErr) throw new Error(`set_with_suppress_failed: ${rpcErr.message}`);
    reconciled++;
  }

  // 3. Atualiza snapshot com refunded_quantity para diff futuro.
  await supabaseAdmin.from('nuvemshop_order_snapshots').upsert({
    integration_id: job.integration_id,
    nuvemshop_order_id: ns_order_id,
    payment_status: order.payment_status ?? null,
    items_snapshot: items.map((p) => ({
      variant_id: p.variant_id,
      quantity: Number(p.quantity) || 0,
      refunded_quantity: Number(p.quantity_refunded) || 0,
    })),
    last_synced_at: new Date().toISOString(),
  });

  console.log(JSON.stringify({
    event: 'reconcile_ok',
    job_id: job.id,
    ns_order_id,
    items_total: items.length,
    reconciled,
    unlimited_skipped: unlimitedSkipped,
    skipped_no_map: skipped.length,
  }));
}
async function processBackfillThenPush(_job: Job): Promise<void> {
  throw new Error('not_implemented_yet:backfill_then_push');
}
