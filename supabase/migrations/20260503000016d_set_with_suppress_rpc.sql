-- 20260503000016d_set_with_suppress_rpc.sql
-- Wrapper de set_inventory_quantity com suppress flag + last_synced bookkeeping.
-- Usado por processReconcile (cancel/refund/voided) para refletir o estado
-- autoritativo da NS sem disparar push echo.
--
-- Defesa em camadas (code-review Important #1, 2026-05-02):
-- 1. set_config('nuvemshop.suppress_trigger', 'true', true) na sessão.
-- 2. set_inventory_quantity já audita em stock_ledger com transaction_type=adjustment.
-- 3. UPDATE nuvemshop_variant_map.last_synced_quantity para defesa adicional.

CREATE OR REPLACE FUNCTION set_inventory_with_suppress(
  p_inventory_id uuid,
  p_new_quantity int,
  p_reason text DEFAULT 'ns_reconcile'
) RETURNS void LANGUAGE plpgsql SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  PERFORM set_config('nuvemshop.suppress_trigger', 'true', true);
  PERFORM set_inventory_quantity(p_inventory_id, p_new_quantity, p_reason);

  -- Camada extra de proteção contra echo push.
  UPDATE nuvemshop_variant_map
  SET last_synced_quantity = p_new_quantity, updated_at = now()
  WHERE modify_inventory_id = p_inventory_id;
END;
$$;

COMMENT ON FUNCTION set_inventory_with_suppress IS
  'Set absoluto de quantity (delegando a set_inventory_quantity para o ledger entry) suprimindo trigger e marcando last_synced. Usado por processReconcile.';
