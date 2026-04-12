-- Rollback Migration 009: Reabilitar Cron Job que Deleta analytics_events
-- Data: 2026-01-19
-- Descrição: Reabilita o cron job que deleta eventos brutos após 7 dias

-- Reabilitar o cron job (jobid = 15)
UPDATE cron.job
SET active = true
WHERE jobid = 15
  AND command LIKE '%DELETE FROM public.analytics_events%';

-- Verificar se foi reabilitado
DO $$
DECLARE
  job_active BOOLEAN;
BEGIN
  SELECT active INTO job_active
  FROM cron.job
  WHERE jobid = 15;
  
  IF job_active = true THEN
    RAISE NOTICE '✅ Cron job reabilitado com sucesso';
  ELSE
    RAISE WARNING '⚠️ Cron job ainda está desabilitado';
  END IF;
END $$;
