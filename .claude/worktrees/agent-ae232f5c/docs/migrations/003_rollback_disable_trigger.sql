-- Rollback: Reabilitar trigger de agregação
-- ATENÇÃO: Apenas usar se testes mostrarem que performance melhorou
-- Data: 2026-01-13

ALTER TABLE analytics_events 
ENABLE TRIGGER analytics_aggregation_trigger;

-- Verificar status
SELECT 
  tgname as trigger_name,
  tgenabled as status,
  CASE 
    WHEN tgenabled = 'D' THEN 'DISABLED'
    WHEN tgenabled = 'O' THEN '✅ ENABLED (reativado)'
    ELSE 'UNKNOWN'
  END as status_text
FROM pg_trigger 
WHERE tgname = 'analytics_aggregation_trigger';

RAISE NOTICE '✅ Trigger analytics_aggregation_trigger REABILITADO';
RAISE NOTICE '⚠️ ATENÇÃO: Testar performance antes de usar em produção!';

