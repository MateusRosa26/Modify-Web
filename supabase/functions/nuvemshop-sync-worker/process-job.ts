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

export interface Job {
  id: string;
  integration_id: string;
  job_type: 'push_stock_to_ns' | 'pull_stock_from_ns' | 'reconcile_stock_from_ns' | 'backfill_then_push';
  payload: Record<string, unknown>;
  attempts: number;
  max_attempts: number;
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
}

// Handlers — implementados nas Tasks 20-23.
async function processPush(_job: Job): Promise<void> {
  throw new Error('not_implemented_yet:push_stock_to_ns');
}
async function processPull(_job: Job): Promise<void> {
  throw new Error('not_implemented_yet:pull_stock_from_ns');
}
async function processReconcile(_job: Job): Promise<void> {
  throw new Error('not_implemented_yet:reconcile_stock_from_ns');
}
async function processBackfillThenPush(_job: Job): Promise<void> {
  throw new Error('not_implemented_yet:backfill_then_push');
}
