-- =====================================================
-- ROLLBACK: 011_add_vertical_banner_to_seller_profiles
-- =====================================================
-- Descrição: Remove a coluna vertical_banner da tabela seller_profiles
-- Data: 2025-01-XX
-- =====================================================

-- =====================================================
-- REMOVER COLUNA
-- =====================================================

ALTER TABLE seller_profiles
DROP COLUMN IF EXISTS vertical_banner;
