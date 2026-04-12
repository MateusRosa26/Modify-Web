-- =====================================================
-- Schedule referral-cron to run every 6 hours
-- Releases commissions past 14-day quarantine
-- =====================================================

CREATE EXTENSION IF NOT EXISTS pg_cron;
CREATE EXTENSION IF NOT EXISTS pg_net;

SELECT cron.schedule(
  'referral-quarantine-release',
  '0 */6 * * *',
  $$SELECT net.http_post(
    url := current_setting('supabase.url') || '/functions/v1/referral-cron',
    headers := jsonb_build_object(
      'Authorization', 'Bearer ' || current_setting('supabase.service_role_key'),
      'Content-Type', 'application/json'
    ),
    body := '{}'::jsonb
  )$$
);
