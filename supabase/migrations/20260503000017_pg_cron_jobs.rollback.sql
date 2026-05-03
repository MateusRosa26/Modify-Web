DO $$
BEGIN
  PERFORM cron.unschedule('nuvemshop-sync-worker');
EXCEPTION WHEN OTHERS THEN
  NULL;
END $$;

DO $$
BEGIN
  PERFORM cron.unschedule('nuvemshop-stale-job-recovery');
EXCEPTION WHEN OTHERS THEN
  NULL;
END $$;

DO $$
BEGIN
  PERFORM cron.unschedule('nuvemshop-drift-monitor');
EXCEPTION WHEN OTHERS THEN
  NULL;
END $$;
