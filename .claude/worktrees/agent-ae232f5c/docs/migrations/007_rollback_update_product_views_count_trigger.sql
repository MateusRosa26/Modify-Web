-- Rollback Migration 007: Remover Trigger de Atualização de views_count
-- Data: 2026-01-19
-- Descrição: Remove o trigger e função que atualiza views_count automaticamente

-- Remover trigger
DROP TRIGGER IF EXISTS trigger_update_product_views_count ON analytics_events;

-- Remover função
DROP FUNCTION IF EXISTS update_product_views_count();

-- Verificar se foi removido
DO $$
DECLARE
  trigger_count INTEGER;
BEGIN
  SELECT COUNT(*) INTO trigger_count
  FROM information_schema.triggers
  WHERE trigger_name = 'trigger_update_product_views_count';
  
  IF trigger_count = 0 THEN
    RAISE NOTICE '✅ Trigger removido com sucesso';
  ELSE
    RAISE WARNING '⚠️ Trigger ainda existe';
  END IF;
END $$;
