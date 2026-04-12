-- Migration 009: Desabilitar Cron Job que Deleta analytics_events
-- Data: 2026-01-19
-- Descrição: Desabilita o cron job que deleta eventos brutos após 7 dias
--            Isso garante que dados brutos sejam preservados para análises

-- Desabilitar o cron job (jobid = 15)
UPDATE cron.job
SET active = false
WHERE jobid = 15
  AND command LIKE '%DELETE FROM public.analytics_events%';

-- Verificar se foi desabilitado
DO $$
DECLARE
  job_active BOOLEAN;
BEGIN
  SELECT active INTO job_active
  FROM cron.job
  WHERE jobid = 15;
  
  IF job_active = false THEN
    RAISE NOTICE '✅ Cron job desabilitado com sucesso';
  ELSE
    RAISE WARNING '⚠️ Cron job ainda está ativo';
  END IF;
END $$;
