-- 20260503000013_set_inventory_quantity_rpc.sql
-- RPC para reconcile (set absoluto, não delta).
-- Usada pelo worker do nuvemshop-sync-worker em job_type='reconcile_stock_from_ns'.
--
-- Divergência do plano (verificada empiricamente em 2026-05-02):
-- stock_ledger.transaction_type tem CHECK que aceita só
-- {sale, reservation, release, expiration, adjustment}. Plano sugeria
-- 'reconcile' — substituído por 'adjustment' (semanticamente correto:
-- é um ajuste de estoque). A intenção 'ns_reconcile' é preservada no
-- campo `reason` (varchar nullable, sem CHECK).

CREATE OR REPLACE FUNCTION set_inventory_quantity(
  p_inventory_id uuid,
  p_new_quantity int,
  p_reason text DEFAULT 'ns_reconcile'
) RETURNS void LANGUAGE plpgsql SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_previous int;
  v_product_id uuid;
BEGIN
  SELECT quantity, product_id INTO v_previous, v_product_id
  FROM product_inventory WHERE id = p_inventory_id FOR UPDATE;

  IF v_previous IS NULL THEN
    RAISE EXCEPTION 'Inventory % not found', p_inventory_id;
  END IF;

  UPDATE product_inventory
  SET quantity = p_new_quantity, updated_at = now()
  WHERE id = p_inventory_id;

  INSERT INTO stock_ledger (
    product_id, inventory_id, transaction_type,
    quantity_change, previous_quantity, new_quantity, reason
  ) VALUES (
    v_product_id, p_inventory_id, 'adjustment',
    p_new_quantity - v_previous, v_previous, p_new_quantity, p_reason
  );
END;
$$;

COMMENT ON FUNCTION set_inventory_quantity IS
  'Set absoluto de quantity para reconcile pós-cancel/refund NS. Audita em stock_ledger com transaction_type=adjustment + reason customizado.';
