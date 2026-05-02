-- 20260503000016_enqueue_ns_push_trigger.sql
-- Trigger AFTER UPDATE OF quantity em product_inventory que enfileira push pra NS.
-- Gateada por seller_integrations.sync_enabled (default false → trigger é no-op).
--
-- Anti-loop em camadas:
--   1. WHEN clause: skip se nuvemshop.suppress_trigger='true' na sessão atual
--      (worker do pull/reconcile seta antes do UPDATE via SET LOCAL).
--   2. WHEN clause: skip se NEW.quantity = OLD.quantity (no-op update).
--   3. Body: comparação NEW.quantity vs nuvemshop_variant_map.last_synced_quantity
--      → se já bate, não enfileirar (evita ciclo se UPDATE veio de outro caminho).
--   4. Body: feature flag sync_enabled (default false) → no-op para sellers
--      sem rollout.
--
-- Spec: docs/superpowers/specs/2026-04-30-nuvemshop-stock-sync-design.md.

CREATE OR REPLACE FUNCTION enqueue_ns_push_job() RETURNS TRIGGER LANGUAGE plpgsql SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_integration_id uuid;
  v_existing_job_id uuid;
  v_sync_enabled boolean;
  v_variant_map_id uuid;
  v_last_synced int;
  v_is_unlimited boolean;
BEGIN
  -- Tenta o caminho rápido: produto já tem variant_map populado.
  SELECT vm.id, pm.integration_id, vm.last_synced_quantity, vm.is_unlimited_stock
  INTO v_variant_map_id, v_integration_id, v_last_synced, v_is_unlimited
  FROM nuvemshop_variant_map vm
  JOIN nuvemshop_product_map pm ON pm.id = vm.product_map_id
  WHERE vm.modify_inventory_id = NEW.id;

  -- Caminho lento: variant_map ainda não existe (produto importado pré-sync ou
  -- backfill ainda não rodou). Tenta achar product_map → enfileira backfill_then_push.
  IF v_integration_id IS NULL THEN
    SELECT pm.integration_id INTO v_integration_id
    FROM nuvemshop_product_map pm
    JOIN product_inventory pi ON pi.product_id = pm.modify_product_id
    WHERE pi.id = NEW.id
    LIMIT 1;

    IF v_integration_id IS NULL THEN
      RETURN NEW;  -- Produto não é da NS, sai silenciosamente.
    END IF;

    SELECT sync_enabled INTO v_sync_enabled FROM seller_integrations WHERE id = v_integration_id;
    IF NOT COALESCE(v_sync_enabled, false) THEN
      RETURN NEW;  -- Feature flag off para esse seller.
    END IF;

    INSERT INTO nuvemshop_sync_queue (integration_id, job_type, payload)
    VALUES (v_integration_id, 'backfill_then_push',
            jsonb_build_object('inventory_id', NEW.id, 'product_id', NEW.product_id));
    RETURN NEW;
  END IF;

  -- Caminho rápido: variant_map existe.
  SELECT sync_enabled INTO v_sync_enabled FROM seller_integrations WHERE id = v_integration_id;
  IF NOT COALESCE(v_sync_enabled, false) THEN
    RETURN NEW;
  END IF;

  -- Estoque infinito na NS: nada a sincronizar.
  IF v_is_unlimited THEN
    RETURN NEW;
  END IF;

  -- Anti-loop: já refletido na NS.
  IF NEW.quantity IS NOT DISTINCT FROM v_last_synced THEN
    RETURN NEW;
  END IF;

  -- Coalescing: se já existe job pending pra essa variante, só atualiza next_attempt_at
  -- (evita fila inflar com pushes redundantes para a mesma variante).
  SELECT id INTO v_existing_job_id
  FROM nuvemshop_sync_queue
  WHERE integration_id = v_integration_id
    AND job_type = 'push_stock_to_ns'
    AND status = 'pending'
    AND payload->>'variant_map_id' = v_variant_map_id::text
  LIMIT 1;

  IF v_existing_job_id IS NOT NULL THEN
    UPDATE nuvemshop_sync_queue
    SET next_attempt_at = now(), updated_at = now()
    WHERE id = v_existing_job_id;
  ELSE
    INSERT INTO nuvemshop_sync_queue (integration_id, job_type, payload)
    VALUES (v_integration_id, 'push_stock_to_ns',
            jsonb_build_object('variant_map_id', v_variant_map_id, 'inventory_id', NEW.id));
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_enqueue_ns_push ON product_inventory;
CREATE TRIGGER trg_enqueue_ns_push
AFTER UPDATE OF quantity ON product_inventory
FOR EACH ROW
WHEN (
  current_setting('nuvemshop.suppress_trigger', true) IS DISTINCT FROM 'true'
  AND OLD.quantity IS DISTINCT FROM NEW.quantity
)
EXECUTE FUNCTION enqueue_ns_push_job();

COMMENT ON FUNCTION enqueue_ns_push_job IS
  'Enfileira push pra NS quando quantity muda. Gateada por seller_integrations.sync_enabled (default false). Anti-loop via last_synced_quantity + suppress_trigger session GUC.';
