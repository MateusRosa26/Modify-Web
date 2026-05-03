// nuvemshop-stale-job-recovery — invocado por pg_cron a cada 10 min.
// Pega jobs em status='processing' há mais de 5 min (worker travou,
// timeout, deploy interrompido) e devolve para 'pending' para retry.

// @ts-expect-error Deno-only npm specifier
import { createClient } from 'npm:@supabase/supabase-js@2';

declare const Deno: { env: { get(key: string): string | undefined }; serve: (handler: (req: Request) => Response | Promise<Response>) => void };

const STALE_THRESHOLD_MS = 5 * 60_000;

const supabase = createClient(
  Deno.env.get('SUPABASE_URL')!,
  Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!,
);

Deno.serve(async () => {
  const cutoff = new Date(Date.now() - STALE_THRESHOLD_MS).toISOString();

  const { data, error } = await supabase
    .from('nuvemshop_sync_queue')
    .update({
      status: 'pending',
      next_attempt_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    })
    .eq('status', 'processing')
    .lt('updated_at', cutoff)
    .select('id');

  if (error) {
    console.error(JSON.stringify({ event: 'stale_recovery_failed', error: error.message }));
    return new Response(JSON.stringify({ error: error.message }), {
      status: 500,
      headers: { 'Content-Type': 'application/json' },
    });
  }

  const recovered = data?.length ?? 0;
  console.log(JSON.stringify({ event: 'stale_recovered', count: recovered, cutoff }));

  return new Response(JSON.stringify({ recovered }), {
    status: 200,
    headers: { 'Content-Type': 'application/json' },
  });
});
