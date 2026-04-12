-- =====================================================
-- MIGRATION: 013_add_loungewear_seller_tag
-- =====================================================
-- Descrição: Adiciona o estilo de loja "Loungewear" à tabela seller_tags.
--            Roupas versáteis que transitam entre casa e saídas casuais.
-- Rollback: Ver arquivo 013_rollback_add_loungewear_seller_tag.sql
-- =====================================================

INSERT INTO seller_tags (value, label, color, background_color, category_keys)
VALUES (
  'loungewear',
  'Loungewear - Roupas versáteis que transitam entre casa e saídas casuais',
  'text-rose-700',
  'bg-rose-50 border-rose-200',
  ARRAY['estilo']::text[]
)
ON CONFLICT (value) DO UPDATE SET
  label = EXCLUDED.label,
  color = EXCLUDED.color,
  background_color = EXCLUDED.background_color,
  category_keys = EXCLUDED.category_keys;
