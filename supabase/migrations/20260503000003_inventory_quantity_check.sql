-- 20260503000003_inventory_quantity_check.sql
-- Adiciona CHECK constraint que impede quantity < 0.
-- fn_decrement_stock_on_order_item já usa GREATEST(0, ...) (defesa local);
-- esta CHECK é defesa em profundidade.
-- Spec: docs/superpowers/specs/2026-04-30-nuvemshop-stock-sync-design.md (P2).

-- NOT VALID inicial não bloqueia leituras durante validação.
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'chk_quantity_non_negative'
  ) THEN
    ALTER TABLE product_inventory
      ADD CONSTRAINT chk_quantity_non_negative CHECK (quantity >= 0) NOT VALID;
  END IF;
END $$;

-- VALIDATE em statement separado (não bloqueia leituras durante validação).
ALTER TABLE product_inventory VALIDATE CONSTRAINT chk_quantity_non_negative;
