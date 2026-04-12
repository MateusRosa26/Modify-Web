-- =====================================================
-- MIGRATION: 012_add_category_id_to_seller_store_sections
-- =====================================================
-- Descrição: Adiciona category_id em seller_store_sections para que seções AUTO
--            permaneçam vinculadas à categoria mesmo após renomeação (por id).
-- Rollback: Ver arquivo 012_rollback_add_category_id_to_seller_store_sections.sql
-- =====================================================

-- =====================================================
-- PARTE 1: ADICIONAR COLUNA
-- =====================================================

ALTER TABLE seller_store_sections
ADD COLUMN IF NOT EXISTS category_id UUID NULL REFERENCES product_categories(id) ON DELETE SET NULL;

COMMENT ON COLUMN seller_store_sections.category_id IS 'Para seções AUTO: id da categoria; permite que a seção siga a categoria mesmo após renomeação.';

-- =====================================================
-- PARTE 2: BACKFILL - preencher category_id nas AUTO existentes pelo nome
-- (subquery garante um único id por seção mesmo se houver mais de uma categoria com mesmo nome)
-- =====================================================

UPDATE seller_store_sections s
SET category_id = (SELECT c.id FROM product_categories c WHERE c.name = s.name LIMIT 1)
WHERE s.section_type = 'AUTO'
  AND s.category_id IS NULL;
