// nuvemshop-sync-worker — invocado por pg_cron 1x/min.
// Pega N jobs pending da fila via FOR UPDATE SKIP LOCKED, processa em paralelo,
// reporta sumário. Spec: docs/superpowers/specs/2026-04-30-nuvemshop-stock-sync-design.md.

// @ts-expect-error Deno-only npm specifier
import { createClient } from 'npm:@supabase/supabase-js@2';
import { processJob, type Job } from './process-job.ts';

declare const Deno: { env: { get(key: string): string | undefined }; serve: (handler: (req: Request) => Response | Promise<Response>) => void };

const supabaseAdmin = createClient(
  Deno.env.get('SUPABASE_URL')!,
  Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!,
);

const BATCH_SIZE = 50;

Deno.serve(async () => {
  const { data: jobs, error } = await supabaseAdmin.rpc('claim_ns_sync_jobs', {
    p_limit: BATCH_SIZE,
  });

  if (error) {
    console.error(JSON.stringify({ event: 'claim_failed', error: error.message }));
    return new Response(JSON.stringify({ error: error.message }), {
      status: 500,
      headers: { 'Content-Type': 'application/json' },
    });
  }

  const claimedJobs = (jobs ?? []) as Job[];
  const results = await Promise.allSettled(claimedJobs.map((j) => processJob(j)));
  const summary = {
    claimed: claimedJobs.length,
    fulfilled: results.filter((r) => r.status === 'fulfilled').length,
    rejected: results.filter((r) => r.status === 'rejected').length,
  };

  console.log(JSON.stringify({ event: 'tick_complete', ...summary }));

  return new Response(JSON.stringify(summary), {
    status: 200,
    headers: { 'Content-Type': 'application/json' },
  });
});
