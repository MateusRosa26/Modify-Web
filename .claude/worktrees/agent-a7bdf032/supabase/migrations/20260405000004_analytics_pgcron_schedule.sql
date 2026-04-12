-- supabase/migrations/20260405000004_analytics_pgcron_schedule.sql
-- Schedule analytics cron jobs

-- Ensure pg_cron is enabled
CREATE EXTENSION IF NOT EXISTS pg_cron;

-- Daily aggregation at 03:00 UTC (processes previous 2 days)
SELECT cron.schedule(
  'aggregate-daily-metrics',
  '0 3 * * *',
  $$SELECT aggregate_daily_metrics()$$
);

-- Daily cleanup at 05:00 UTC (only if aggregation succeeded)
SELECT cron.schedule(
  'cleanup-old-events',
  '0 5 * * *',
  $$SELECT cleanup_old_events()$$
);
