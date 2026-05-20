-- product_inventory.sku — SKU por variante (size × color).
-- Origem: import NS ou edição manual no painel do seller.
-- Nullable; sem UNIQUE (duplicados sinalizados via warning na UI).
--
-- Não-transacional por causa do CREATE INDEX CONCURRENTLY.

ALTER TABLE product_inventory ADD COLUMN IF NOT EXISTS sku TEXT;

CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_product_inventory_sku
  ON product_inventory(sku) WHERE sku IS NOT NULL;

COMMENT ON COLUMN product_inventory.sku IS
  'SKU por variante (size×color). Origem: import NS ou edição manual.
   NULL permitido. Sem UNIQUE — duplicados sinalizados via warning na UI.';
