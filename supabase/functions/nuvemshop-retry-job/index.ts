// nuvemshop-retry-job — chamado pelo painel seller (botão "Tentar de novo"
// em FailedJobsList). Reseta um job failed para pending com attempts=0.
// Validate ownership: jobId → integration_id → seller_id → user_id == auth.uid().

// @ts-expect-error Deno-only npm specifier
import { createClient } from 'npm:@supabase/supabase-js@2';

declare const Deno: { env: { get(key: string): string | undefined }; serve: (handler: (req: Request) => Response | Promise<Response>) => void };

const SUPABASE_URL = Deno.env.get('SUPABASE_URL')!;
const SUPABASE_ANON_KEY = Deno.env.get('SUPABASE_ANON_KEY')!;
const SERVICE_ROLE = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;

const supabaseAdmin = createClient(SUPABASE_URL, SERVICE_ROLE);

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

  let body: { jobId?: string };
  try {
    body = await req.json();
  } catch {
    return jsonResponse({ error: 'invalid_json' }, 400);
  }
  const jobId = body.jobId;
  if (!jobId) return jsonResponse({ error: 'missing_jobId' }, 400);

  // Ownership: job.integration_id → seller_integrations.seller_id → seller_profiles.user_id.
  const { data: job, error: jobErr } = await supabaseAdmin
    .from('nuvemshop_sync_queue')
    .select(`
      id,
      status,
      integration:seller_integrations!inner(
        id,
        seller:seller_profiles!inner(user_id)
      )
    `)
    .eq('id', jobId)
    .maybeSingle();

  if (jobErr) {
    console.error(JSON.stringify({ event: 'job_lookup_failed', error: jobErr.message }));
    return jsonResponse({ error: 'internal' }, 500);
  }
  if (!job) return jsonResponse({ error: 'job_not_found' }, 404);

  // eslint-disable-next-line @typescript-eslint/no-explicit-any -- deno-lint-ignore no-explicit-any
  const integration = job.integration as any;
   
  const seller = Array.isArray(integration) ? integration[0]?.seller : integration?.seller;
  const ownerUserId = Array.isArray(seller) ? seller[0]?.user_id : seller?.user_id;

  if (ownerUserId !== userId) {
    return jsonResponse({ error: 'forbidden' }, 403);
  }

  // Só faz sentido retry em jobs failed; se for completed ou processing,
  // ignora silenciosamente.
  if (job.status !== 'failed') {
    return jsonResponse({ error: 'not_retryable', status: job.status }, 409);
  }

  const { error: updErr } = await supabaseAdmin
    .from('nuvemshop_sync_queue')
    .update({
      status: 'pending',
      attempts: 0,
      next_attempt_at: new Date().toISOString(),
      last_error: null,
      updated_at: new Date().toISOString(),
    })
    .eq('id', jobId);

  if (updErr) {
    console.error(JSON.stringify({ event: 'job_retry_update_failed', error: updErr.message }));
    return jsonResponse({ error: 'internal' }, 500);
  }

  console.log(JSON.stringify({ event: 'job_retry_ok', job_id: jobId, user_id: userId }));
  return jsonResponse({ success: true });
});
