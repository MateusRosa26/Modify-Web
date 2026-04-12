-- =====================================================
-- MIGRATION: 011_add_vertical_banner_to_seller_profiles
-- =====================================================
-- Descrição: Adiciona coluna vertical_banner na tabela seller_profiles
-- Data: 2025-01-XX
-- Rollback: Ver arquivo 011_rollback_add_vertical_banner_to_seller_profiles.sql
-- =====================================================

-- =====================================================
-- PARTE 1: ADICIONAR COLUNA
-- =====================================================

ALTER TABLE seller_profiles
ADD COLUMN IF NOT EXISTS vertical_banner TEXT;

-- =====================================================
-- PARTE 2: ADICIONAR COMENTÁRIO
-- =====================================================

COMMENT ON COLUMN seller_profiles.vertical_banner IS 'URL do banner vertical opcional da loja, usado na página de explorar lojas';
