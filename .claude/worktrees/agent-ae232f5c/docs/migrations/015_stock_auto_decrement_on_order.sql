-- =====================================================
-- Migration 015: Stock auto-decrement on order placement
-- Aplicada em: 2026-02-26
-- =====================================================
--
-- Problema: product_inventory.quantity nunca era reduzido ao realizar um pedido.
-- A validação de estoque existia só no frontend (useStockValidation) mas não
-- havia nenhuma operação de escrita ao criar order_items.
--
-- Solução: dois triggers no banco de dados:
--   1. tg_decrement_stock_on_order_item — AFTER INSERT em order_items
--      Decrementa quantity e available_quantity na linha correspondente de
--      product_inventory (match por product_id + size_name + color_name).
--      O trigger sync_product_stock (já existente) é disparado em seguida e
--      atualiza products.is_in_stock / stock_quantity automaticamente.
--
--   2. tg_restore_stock_on_order_cancel — AFTER UPDATE em orders
--      Restaura o estoque quando o status muda para CANCELLED ou REFUNDED.
--      Previne restauração dupla checando se o status anterior já era terminal.
-- =====================================================

-- 1. Função: decrementa estoque ao inserir order_item
CREATE OR REPLACE FUNCTION fn_decrement_stock_on_order_item()
RETURNS TRIGGER AS $$
BEGIN
  -- Ignorar se tamanho ou cor não estiver preenchido
  IF NEW.selected_size IS NULL OR NEW.selected_color IS NULL THEN
    RETURN NEW;
  END IF;

  UPDATE product_inventory
  SET
    quantity           = GREATEST(0, quantity - NEW.quantity),
    available_quantity = GREATEST(0, COALESCE(available_quantity, quantity) - NEW.quantity),
    updated_at         = NOW()
  WHERE product_id = NEW.product_id
    AND size_name   = NEW.selected_size
    AND color_name  = NEW.selected_color
    AND is_active   = true;

  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- 2. Trigger em order_items (INSERT)
DROP TRIGGER IF EXISTS tg_decrement_stock_on_order_item ON order_items;
CREATE TRIGGER tg_decrement_stock_on_order_item
  AFTER INSERT ON order_items
  FOR EACH ROW
  EXECUTE FUNCTION fn_decrement_stock_on_order_item();

-- 3. Função: restaura estoque ao cancelar ou reembolsar pedido
CREATE OR REPLACE FUNCTION fn_restore_stock_on_order_cancel()
RETURNS TRIGGER AS $$
BEGIN
  -- Só age ao transicionar PARA cancelado/reembolsado
  -- e evita restauração dupla se já estava em estado terminal
  IF NEW.status IN ('CANCELLED', 'REFUNDED')
     AND (OLD.status IS NULL OR OLD.status NOT IN ('CANCELLED', 'REFUNDED')) THEN

    UPDATE product_inventory pi
    SET
      quantity           = pi.quantity + oi.quantity,
      available_quantity = COALESCE(pi.available_quantity, 0) + oi.quantity,
      updated_at         = NOW()
    FROM order_items oi
    WHERE oi.order_id   = NEW.id
      AND pi.product_id = oi.product_id
      AND pi.size_name  = oi.selected_size
      AND pi.color_name = oi.selected_color
      AND pi.is_active  = true;

  END IF;

  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- 4. Trigger em orders (UPDATE)
DROP TRIGGER IF EXISTS tg_restore_stock_on_order_cancel ON orders;
CREATE TRIGGER tg_restore_stock_on_order_cancel
  AFTER UPDATE ON orders
  FOR EACH ROW
  EXECUTE FUNCTION fn_restore_stock_on_order_cancel();

-- =====================================================
-- Rollback (caso necessário):
-- DROP TRIGGER IF EXISTS tg_decrement_stock_on_order_item ON order_items;
-- DROP FUNCTION IF EXISTS fn_decrement_stock_on_order_item();
-- DROP TRIGGER IF EXISTS tg_restore_stock_on_order_cancel ON orders;
-- DROP FUNCTION IF EXISTS fn_restore_stock_on_order_cancel();
-- =====================================================
