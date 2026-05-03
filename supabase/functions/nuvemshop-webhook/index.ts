// nuvemshop-webhook — recebe webhooks NS (order/paid|updated|cancelled|voided|app/uninstalled),
// valida HMAC-SHA256 do body, deduplica via nuvemshop_processed_events e enfileira jobs.
// Spec: docs/superpowers/specs/2026-04-30-nuvemshop-stock-sync-design.md.

// @ts-expect-error Deno-only npm specifier
import { createClient } from 'npm:@supabase/supabase-js@2';
import { validateHmac } from './hmac.ts';

declare const Deno: { env: { get(key: string): string | undefined }; serve: (handler: (req: Request) => Response | Promise<Response>) => void };

const SUPABASE_URL = Deno.env.get('SUPABASE_URL')!;
const SUPABASE_SERVICE_ROLE_KEY = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
const NUVEMSHOP_CLIENT_SECRET = Deno.env.get('NUVEMSHOP_CLIENT_SECRET');

const supabaseAdmin = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY);

const SUPPORTED_EVENTS = new Set([
  'order/paid',
  'order/updated',
  'order/cancelled',
  'order/voided',
  'app/uninstalled',
]);

const JOB_TYPE_BY_EVENT: Record<string, string> = {
  'order/paid': 'pull_stock_from_ns',
  'order/updated': 'reconcile_stock_from_ns',
  'order/cancelled': 'reconcile_stock_from_ns',
  'order/voided': 'reconcile_stock_from_ns',
};

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

Deno.serve(async (req) => {
  if (req.method !== 'POST') {
    return jsonResponse({ error: 'method_not_allowed' }, 405);
  }

  if (!NUVEMSHOP_CLIENT_SECRET) {
    console.error(JSON.stringify({ event: 'missing_client_secret_env' }));
    return jsonResponse({ error: 'misconfigured' }, 500);
  }

  const rawBody = await req.text();
  const signature = req.headers.get('x-linkedstore-hmac-sha256');

  if (!signature) {
    return jsonResponse({ error: 'missing_signature' }, 401);
  }

  const valid = await validateHmac(rawBody, signature, NUVEMSHOP_CLIENT_SECRET);
  if (!valid) {
    return jsonResponse({ error: 'invalid_signature' }, 401);
  }

  let payload: { event?: string; store_id?: number; id?: number };
  try {
    payload = JSON.parse(rawBody);
  } catch {
    return jsonResponse({ error: 'invalid_json' }, 400);
  }

  const { event, store_id, id: resourceId } = payload;
  if (!event || !store_id || !resourceId) {
    return jsonResponse({ error: 'missing_fields' }, 400);
  }
  if (!SUPPORTED_EVENTS.has(event)) {
    return jsonResponse({ ignored: true, reason: 'unsupported_event' }, 200);
  }

  const { data: integration, error: intErr } = await supabaseAdmin
    .from('seller_integrations')
    .select('id, is_active, sync_enabled')
    .eq('platform', 'nuvemshop')
    .eq('platform_store_id', String(store_id))
    .maybeSingle();

  if (intErr) {
    console.error(JSON.stringify({ event: 'integration_lookup_failed', error: intErr.message }));
    return jsonResponse({ error: 'internal' }, 500);
  }
  if (!integration) {
    console.log(JSON.stringify({ event: 'unknown_store', store_id }));
    return jsonResponse({ ignored: true, reason: 'unknown_store' }, 200);
  }

  // Idempotência: UNIQUE em (integration_id, event_type, resource_id, occurred_at)
  // bloqueia processamento duplicado se NS reentregar.
  const { error: idemErr } = await supabaseAdmin
    .from('nuvemshop_processed_events')
    .insert({
      integration_id: integration.id,
      event_type: event,
      resource_id: resourceId,
      occurred_at: new Date().toISOString(),
    });

  if (idemErr && idemErr.code === '23505') {
    return jsonResponse({ duplicate: true }, 200);
  }
  if (idemErr) {
    console.error(JSON.stringify({ event: 'idempotency_insert_failed', error: idemErr.message }));
    return jsonResponse({ error: 'internal' }, 500);
  }

  // app/uninstalled: desativa integração imediatamente, não enfileira job.
  if (event === 'app/uninstalled') {
    await supabaseAdmin
      .from('seller_integrations')
      .update({ is_active: false, sync_enabled: false })
      .eq('id', integration.id);
    console.log(JSON.stringify({ event: 'app_uninstalled', integration_id: integration.id }));
    return jsonResponse({ uninstalled: true }, 200);
  }

  // Feature flag: sem sync_enabled, ignoramos silenciosamente os order/* events.
  if (!integration.sync_enabled) {
    return jsonResponse({ ignored: true, reason: 'sync_disabled' }, 200);
  }

  const jobType = JOB_TYPE_BY_EVENT[event];
  if (!jobType) {
    return jsonResponse({ ignored: true, reason: 'no_job_type_mapped' }, 200);
  }

  const { error: enqueueErr } = await supabaseAdmin
    .from('nuvemshop_sync_queue')
    .insert({
      integration_id: integration.id,
      job_type: jobType,
      payload: { ns_order_id: resourceId, event },
    });

  if (enqueueErr) {
    console.error(JSON.stringify({ event: 'enqueue_failed', error: enqueueErr.message }));
    return jsonResponse({ error: 'internal' }, 500);
  }

  return jsonResponse({ enqueued: true, job_type: jobType }, 200);
});
