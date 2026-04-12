-- =====================================================
-- ROLLBACK: 012_add_category_id_to_seller_store_sections
-- =====================================================

ALTER TABLE seller_store_sections
DROP COLUMN IF EXISTS category_id;
