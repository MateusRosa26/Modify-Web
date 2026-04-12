-- Rollback Migration 008: Remover Trigger de analytics_product_metrics
-- Data: 2026-01-19
-- Descrição: Remove o trigger que popula analytics_product_metrics automaticamente

-- Remover trigger
DROP TRIGGER IF EXISTS trigger_update_product_metrics ON analytics_events;

-- Remover função
DROP FUNCTION IF EXISTS update_product_metrics_on_event();

-- Verificar se o trigger foi removido
DO $$
DECLARE
  trigger_count INTEGER;
BEGIN
  SELECT COUNT(*) INTO trigger_count
  FROM information_schema.triggers
  WHERE trigger_name = 'trigger_update_product_metrics'
    AND event_object_table = 'analytics_events';
  
  IF trigger_count = 0 THEN
    RAISE NOTICE '✅ Trigger removido com sucesso';
  ELSE
    RAISE WARNING '⚠️ Trigger ainda existe';
  END IF;
END $$;
