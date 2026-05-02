ALTER TABLE nuvemshop_product_map DROP CONSTRAINT IF EXISTS chk_nuvemshop_product_map_sync_status;
ALTER TABLE nuvemshop_product_map DROP COLUMN IF EXISTS sync_status;
