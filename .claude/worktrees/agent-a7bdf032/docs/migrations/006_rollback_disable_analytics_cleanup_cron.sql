-- Rollback Migration 006: Reabilitar Cron Job que Deleta Eventos de Analytics
-- Data: 2026-01-19
-- Descrição: Reabilita o cron job que deleta eventos de analytics após 7 dias

-- Reabilitar o cron job que deleta eventos de analytics
UPDATE cron.job
SET active = true
WHERE jobid = 15
  AND command LIKE '%DELETE FROM public.analytics_events%';

-- Verificar se foi reabilitado
DO $$
DECLARE
  job_count INTEGER;
BEGIN
  SELECT COUNT(*) INTO job_count
  FROM cron.job
  WHERE jobid = 15 AND active = true;
  
  IF job_count > 0 THEN
    RAISE NOTICE '✅ Cron job de limpeza de analytics reabilitado com sucesso';
  ELSE
    RAISE WARNING '⚠️ Cron job de limpeza de analytics não foi encontrado';
  END IF;
END $$;
