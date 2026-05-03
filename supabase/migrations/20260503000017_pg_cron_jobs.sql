-- 20260503000017_pg_cron_jobs.sql
-- Cron jobs do stock sync NS. Padrão Vault validado no Pre-flight Step 0.5
-- (ver docs/superpowers/plans/2026-05-02-nuvemshop-stock-sync.md).
--
-- Por que Vault e não current_setting('supabase.service_role_key'):
-- a GUC NÃO existe em runtime do pg_cron neste projeto — verificado
-- empiricamente via cron 'referral-quarantine-release' que falha
-- consistentemente com 'unrecognized configuration parameter'.
-- O cron 'check-abandoned-carts-daily' usa Vault e funciona; copiamos
-- o mesmo padrão.
--
-- Pré-requisito: secret 'supabase_service_role_key' deve existir em
-- vault.secrets. Esse secret já é mantido pelo projeto.

-- Idempotência: cron.unschedule retorna erro se o job não existe;
-- envolvemos em DO/EXCEPTION pra ignorar.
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

-- 1. Worker — a cada 1 minuto.
SELECT cron.schedule(
  'nuvemshop-sync-worker',
  '* * * * *',
  $cron$
    SELECT net.http_post(
      url := 'https://ubbihsxoyvkprmtaqile.supabase.co/functions/v1/nuvemshop-sync-worker',
      headers := jsonb_build_object(
        'Authorization', 'Bearer ' || (SELECT decrypted_secret FROM vault.decrypted_secrets WHERE name = 'supabase_service_role_key' LIMIT 1),
        'Content-Type', 'application/json'
      ),
      body := '{}'::jsonb,
      timeout_milliseconds := 30000
    );
  $cron$
);

-- 2. Stale-job-recovery — a cada 10 minutos.
SELECT cron.schedule(
  'nuvemshop-stale-job-recovery',
  '*/10 * * * *',
  $cron$
    SELECT net.http_post(
      url := 'https://ubbihsxoyvkprmtaqile.supabase.co/functions/v1/nuvemshop-stale-job-recovery',
      headers := jsonb_build_object(
        'Authorization', 'Bearer ' || (SELECT decrypted_secret FROM vault.decrypted_secrets WHERE name = 'supabase_service_role_key' LIMIT 1),
        'Content-Type', 'application/json'
      ),
      body := '{}'::jsonb,
      timeout_milliseconds := 15000
    );
  $cron$
);

-- 3. Drift-monitor — diário às 04:00 UTC (~01:00 BRT).
SELECT cron.schedule(
  'nuvemshop-drift-monitor',
  '0 4 * * *',
  $cron$
    SELECT net.http_post(
      url := 'https://ubbihsxoyvkprmtaqile.supabase.co/functions/v1/nuvemshop-drift-monitor',
      headers := jsonb_build_object(
        'Authorization', 'Bearer ' || (SELECT decrypted_secret FROM vault.decrypted_secrets WHERE name = 'supabase_service_role_key' LIMIT 1),
        'Content-Type', 'application/json'
      ),
      body := '{}'::jsonb,
      timeout_milliseconds := 60000
    );
  $cron$
);
