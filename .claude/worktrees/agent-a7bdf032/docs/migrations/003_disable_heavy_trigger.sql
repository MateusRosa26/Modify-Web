-- Migration: Desabilitar trigger pesado de agregação
-- Motivo: Trigger síncrono causa timeout em alto volume (teste mostrou: 100 eventos = timeout)
-- Solução: Usar APENAS cron jobs que já estão configurados (#13 e #14)
-- Data: 2026-01-13
-- Autor: Sistema de Analytics Modify

-- 1. Backup do trigger atual (para possível rollback)
DO $$
BEGIN
  INSERT INTO function_backups (function_name, original_definition, notes)
  VALUES (
    'analytics_aggregation_trigger',
    (SELECT pg_get_triggerdef(oid) FROM pg_trigger WHERE tgname = 'analytics_aggregation_trigger'),
    'Backup antes de desabilitar trigger pesado - Teste mostrou timeout com 100+ eventos - 2026-01-13'
  );
  
  RAISE NOTICE '✅ Backup do trigger criado em function_backups';
EXCEPTION
  WHEN OTHERS THEN
    RAISE NOTICE '⚠️ Erro ao criar backup (pode ser que tabela não exista): %', SQLERRM;
END $$;

-- 2. Desabilitar trigger
ALTER TABLE analytics_events 
DISABLE TRIGGER analytics_aggregation_trigger;

RAISE NOTICE '✅ Trigger analytics_aggregation_trigger DESABILITADO';

-- 3. Verificar status
SELECT 
  tgname as trigger_name,
  tgenabled as status,
  CASE 
    WHEN tgenabled = 'D' THEN '✅ DISABLED (correto)'
    WHEN tgenabled = 'O' THEN '❌ ENABLED (incorreto)'
    ELSE '⚠️ UNKNOWN'
  END as status_text,
  'Agregação agora usa APENAS cron jobs #13 (2h) e #14 (2h05)' as nota
FROM pg_trigger 
WHERE tgname = 'analytics_aggregation_trigger';

-- 4. Comentário de documentação
COMMENT ON TRIGGER analytics_aggregation_trigger ON analytics_events IS 
'Trigger DESABILITADO em 2026-01-13 por performance (timeout com 100+ eventos). 
Agregação agora é feita APENAS via cron jobs:
- Job #13: analytics-daily-aggregation-direct (2h da manhã)
- Job #14: analytics-product-metrics-direct (2h05 da manhã)
Cron jobs são mais eficientes para batch processing e não bloqueiam INSERTs.';

