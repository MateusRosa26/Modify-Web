DROP INDEX CONCURRENTLY IF EXISTS idx_product_inventory_sku;
ALTER TABLE product_inventory DROP COLUMN IF EXISTS sku;
