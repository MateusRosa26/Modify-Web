-- Migration 006: Desabilitar Cron Job que Deleta Eventos de Analytics
-- Data: 2026-01-19
-- Descrição: Desabilita o cron job que deleta eventos de analytics após 7 dias
--            Conforme solicitado, os dados de analytics NUNCA devem ser deletados

-- Desabilitar o cron job que deleta eventos de analytics
UPDATE cron.job
SET active = false
WHERE jobid = 15
  AND command LIKE '%DELETE FROM public.analytics_events%';

-- Verificar se foi desabilitado
DO $$
DECLARE
  job_count INTEGER;
BEGIN
  SELECT COUNT(*) INTO job_count
  FROM cron.job
  WHERE jobid = 15 AND active = false;
  
  IF job_count > 0 THEN
    RAISE NOTICE '✅ Cron job de limpeza de analytics desabilitado com sucesso';
  ELSE
    RAISE WARNING '⚠️ Cron job de limpeza de analytics não foi encontrado ou já estava desabilitado';
  END IF;
END $$;

-- Comentário: Este cron job estava deletando eventos brutos após 7 dias
-- Agora os dados serão mantidos indefinidamente para análise histórica completa
