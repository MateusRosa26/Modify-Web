-- =====================================================
-- ROLLBACK: 010_fix_product_inventory_unique_constraint
-- =====================================================
-- Descrição: Reverte as alterações da migration 010
--            Remove as novas constraints e restaura a constraint antiga
-- Data: 2025-01-XX
-- =====================================================

-- =====================================================
-- PARTE 1: REMOVER NOVAS CONSTRAINTS
-- =====================================================

-- Remover constraints que incluem size_name
DROP INDEX IF EXISTS product_inventory_product_id_size_table_id_standard_color_id_size_name_key;
DROP INDEX IF EXISTS product_inventory_product_id_size_table_id_seller_custom_color_id_size_name_key;
DROP INDEX IF EXISTS product_inventory_product_id_subcategory_size_table_id_standard_color_id_size_name_key;
DROP INDEX IF EXISTS product_inventory_product_id_subcategory_size_table_id_seller_custom_color_id_size_name_key;

-- =====================================================
-- PARTE 2: RESTAURAR CONSTRAINT ANTIGA (se necessário)
-- =====================================================

-- NOTA: A constraint antiga pode ter sido removida manualmente ou por outra migration
-- Se você precisar restaurá-la, descomente as linhas abaixo:

-- CREATE UNIQUE INDEX IF NOT EXISTS 
--   product_inventory_product_id_size_table_id_standard_color_i_key
-- ON product_inventory (product_id, size_table_id, standard_color_id)
-- WHERE size_table_id IS NOT NULL AND standard_color_id IS NOT NULL;

-- =====================================================
-- FIM DO ROLLBACK
-- =====================================================
