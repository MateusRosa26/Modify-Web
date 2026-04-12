-- Migration 007: Criar Trigger para Atualizar views_count na Tabela products
-- Data: 2026-01-19
-- Descrição: Atualiza automaticamente o campo views_count na tabela products
--            quando um evento product_view é inserido em analytics_events

-- Função para atualizar views_count quando um product_view é criado
CREATE OR REPLACE FUNCTION update_product_views_count()
RETURNS TRIGGER AS $$
BEGIN
  -- Só atualizar se for um evento product_view e tiver product_id
  IF NEW.event_type = 'product_view' AND NEW.product_id IS NOT NULL THEN
    -- Incrementar views_count na tabela products
    UPDATE products
    SET views_count = COALESCE(views_count, 0) + 1
    WHERE id = NEW.product_id;
    
    -- Log para debug (opcional, pode ser removido em produção)
    RAISE NOTICE 'Atualizado views_count para produto %: +1', NEW.product_id;
  END IF;
  
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Criar trigger que executa a função após inserir evento
DROP TRIGGER IF EXISTS trigger_update_product_views_count ON analytics_events;
CREATE TRIGGER trigger_update_product_views_count
  AFTER INSERT ON analytics_events
  FOR EACH ROW
  EXECUTE FUNCTION update_product_views_count();

-- Atualizar views_count para produtos existentes baseado em eventos já coletados
UPDATE products p
SET views_count = COALESCE((
  SELECT COUNT(*)
  FROM analytics_events ae
  WHERE ae.product_id = p.id
    AND ae.event_type = 'product_view'
), 0)
WHERE EXISTS (
  SELECT 1
  FROM analytics_events ae
  WHERE ae.product_id = p.id
    AND ae.event_type = 'product_view'
);

-- Verificar se o trigger foi criado
DO $$
DECLARE
  trigger_count INTEGER;
BEGIN
  SELECT COUNT(*) INTO trigger_count
  FROM information_schema.triggers
  WHERE trigger_name = 'trigger_update_product_views_count'
    AND event_object_table = 'analytics_events';
  
  IF trigger_count > 0 THEN
    RAISE NOTICE '✅ Trigger criado com sucesso';
  ELSE
    RAISE WARNING '⚠️ Trigger não foi criado';
  END IF;
END $$;
