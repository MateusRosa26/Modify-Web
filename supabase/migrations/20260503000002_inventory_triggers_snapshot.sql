-- 20260503000002_inventory_triggers_snapshot.sql
-- Versionar triggers de inventário existentes no DB remoto.
-- NÃO MUDA COMPORTAMENTO. Idempotente via IF NOT EXISTS.
-- Spec: docs/superpowers/specs/2026-04-30-nuvemshop-stock-sync-design.md (P1).

-- =========================================
-- tg_decrement_stock_on_order_item
-- =========================================
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_trigger WHERE tgname = 'tg_decrement_stock_on_order_item') THEN
    CREATE TRIGGER tg_decrement_stock_on_order_item AFTER INSERT ON public.order_items FOR EACH ROW EXECUTE FUNCTION fn_decrement_stock_on_order_item();
  END IF;
END $$;

-- =========================================
-- tg_restore_stock_on_order_cancel
-- =========================================
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_trigger WHERE tgname = 'tg_restore_stock_on_order_cancel') THEN
    CREATE TRIGGER tg_restore_stock_on_order_cancel AFTER UPDATE ON public.orders FOR EACH ROW EXECUTE FUNCTION fn_restore_stock_on_order_cancel();
  END IF;
END $$;

-- =========================================
-- trigger_audit_inventory_changes
-- =========================================
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_trigger WHERE tgname = 'trigger_audit_inventory_changes') THEN
    CREATE TRIGGER trigger_audit_inventory_changes AFTER INSERT OR UPDATE ON public.product_inventory FOR EACH ROW EXECUTE FUNCTION audit_inventory_changes();
  END IF;
END $$;

-- =========================================
-- trigger_sync_product_stock
-- =========================================
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_trigger WHERE tgname = 'trigger_sync_product_stock') THEN
    CREATE TRIGGER trigger_sync_product_stock AFTER INSERT OR DELETE OR UPDATE ON public.product_inventory FOR EACH ROW EXECUTE FUNCTION sync_product_stock();
  END IF;
END $$;

