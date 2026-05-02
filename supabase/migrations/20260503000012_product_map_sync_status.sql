-- 20260503000012_product_map_sync_status.sql
-- Estado de sync por produto NS-Modify mapeado.
-- 'unmappable' indica que o backfill heurístico falhou e seller precisa Reconectar via UI.

ALTER TABLE nuvemshop_product_map
  ADD COLUMN IF NOT EXISTS sync_status text NOT NULL DEFAULT 'ok';

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'chk_nuvemshop_product_map_sync_status'
  ) THEN
    ALTER TABLE nuvemshop_product_map
      ADD CONSTRAINT chk_nuvemshop_product_map_sync_status
      CHECK (sync_status IN ('ok','unmappable','disabled'));
  END IF;
END $$;

COMMENT ON COLUMN nuvemshop_product_map.sync_status IS
  'Estado do sync para este produto. ok = mapeado normalmente. unmappable = backfill heurístico falhou (UI Reconectar). disabled = seller desativou manualmente.';
