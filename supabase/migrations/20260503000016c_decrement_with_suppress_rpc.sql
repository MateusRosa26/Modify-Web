-- 20260503000016c_decrement_with_suppress_rpc.sql
-- RPC chamada por processPull (worker) ao receber order/paid de NS.
-- Decrementa quantity em product_inventory APLICANDO o suppress flag para
-- que o trigger trg_enqueue_ns_push não enfileire um echo push de volta
-- para a NS (a NS já decrementou no seu lado quando o pedido foi pago).
--
-- Defesa em camadas (code-review Important #1, 2026-05-02):
-- 1. set_config('nuvemshop.suppress_trigger', 'true', true) →
--    o trigger WHEN clause vê 'true' e não dispara.
-- 2. UPDATE nuvemshop_variant_map.last_synced_quantity = NEW.quantity →
--    mesmo se a primeira camada falhar, o body do trigger detecta
--    "já sincronizado" e não enfileira.

CREATE OR REPLACE FUNCTION decrement_inventory_with_suppress(
  p_inventory_id uuid,
  p_quantity int
) RETURNS void LANGUAGE plpgsql SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_new_qty int;
BEGIN
  PERFORM set_config('nuvemshop.suppress_trigger', 'true', true);

  UPDATE product_inventory
  SET quantity = GREATEST(0, quantity - p_quantity), updated_at = now()
  WHERE id = p_inventory_id
  RETURNING quantity INTO v_new_qty;

  IF v_new_qty IS NULL THEN
    RAISE EXCEPTION 'Inventory % not found', p_inventory_id;
  END IF;

  -- Camada 2 do anti-loop: marca last_synced para que mesmo se o trigger
  -- disparar (suppress falhar por algum motivo), ele veja "já sincronizado".
  UPDATE nuvemshop_variant_map
  SET last_synced_quantity = v_new_qty, updated_at = now()
  WHERE modify_inventory_id = p_inventory_id;
END;
$$;

COMMENT ON FUNCTION decrement_inventory_with_suppress IS
  'Decrementa quantity (clamp em 0) suprimindo trigger trg_enqueue_ns_push, e marca last_synced_quantity para defesa em camadas. Usado por processPull no worker.';
