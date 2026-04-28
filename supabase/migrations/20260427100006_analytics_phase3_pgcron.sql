-- supabase/migrations/20260427100006_analytics_phase3_pgcron.sql
-- Schedule Phase 3 jobs. Idempotent: unschedule by name first if present.
-- Rollback:
--   select cron.unschedule('agg-marketplace-daily');
--   select cron.unschedule('refresh-realtime-24h');

do $$
declare
  v_jobid bigint;
begin
  -- Unschedule if already present (idempotent re-runs).
  for v_jobid in
    select jobid from cron.job
    where jobname in ('agg-marketplace-daily','refresh-realtime-24h')
  loop
    perform cron.unschedule(v_jobid);
  end loop;
end$$;

select cron.schedule(
  'agg-marketplace-daily',
  '15 2 * * *',
  $cron$ select public.aggregate_marketplace_daily(); $cron$
);

select cron.schedule(
  'refresh-realtime-24h',
  '*/5 * * * *',
  $cron$ select public.refresh_analytics_realtime_24h(); $cron$
);
