-- 20260503000005_nuvemshop_variant_map.sql
-- Mapping NS variant ↔ Modify inventory row + raw values + estado de sync.
-- Spec: docs/superpowers/specs/2026-04-30-nuvemshop-stock-sync-design.md (Modelo de Dados).

CREATE TABLE IF NOT EXISTS nuvemshop_variant_map (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  product_map_id uuid NOT NULL REFERENCES nuvemshop_product_map(id) ON DELETE CASCADE,
  modify_inventory_id uuid NOT NULL REFERENCES product_inventory(id) ON DELETE CASCADE,
  nuvemshop_variant_id bigint NOT NULL,
  raw_color_value text,
  raw_size_value text,
  is_unlimited_stock boolean NOT NULL DEFAULT false,
  last_synced_quantity int,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT uq_product_map_ns_variant UNIQUE (product_map_id, nuvemshop_variant_id),
  CONSTRAINT uq_modify_inventory UNIQUE (modify_inventory_id)
);

CREATE INDEX IF NOT EXISTS idx_ns_variant_map_inventory ON nuvemshop_variant_map(modify_inventory_id);
CREATE INDEX IF NOT EXISTS idx_ns_variant_map_product_map ON nuvemshop_variant_map(product_map_id);

COMMENT ON TABLE nuvemshop_variant_map IS
  'Mapeia variantes Nuvemshop a inventory rows do Modify. raw_* preservam valores originais NS para backfill heurístico. last_synced_quantity é usado pela trigger trg_enqueue_ns_push para evitar loops.';
