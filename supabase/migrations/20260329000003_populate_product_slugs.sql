-- ============================================================
-- Migration 3: Popular slugs de produtos que ainda não têm
-- ============================================================

BEGIN;

-- 1. Remover constraint UNIQUE do slug (não é necessária — o short_id é o identificador único)
-- Produtos com mesmo nome podem ter mesmo slug, pois a URL inclui o short_id para diferenciar
-- Ex: /moda-feminina/vestidos/camisa-branca-a7b3c1f2 vs /moda-feminina/vestidos/camisa-branca-e9d4f2a1
ALTER TABLE products DROP CONSTRAINT IF EXISTS products_slug_key;
ALTER TABLE products DROP CONSTRAINT IF EXISTS products_slug_key1;
ALTER TABLE products DROP CONSTRAINT IF EXISTS products_slug_unique;

-- 2. Contar quantos produtos estão sem slug (antes)
DO $$
DECLARE
  missing_count INTEGER;
BEGIN
  SELECT COUNT(*) INTO missing_count FROM products WHERE slug IS NULL OR TRIM(slug) = '';
  RAISE NOTICE 'Produtos sem slug antes da migration: %', missing_count;
END $$;

-- 3. Popular slug a partir do nome do produto
UPDATE products
SET slug = LOWER(
  REGEXP_REPLACE(
    REGEXP_REPLACE(
      REGEXP_REPLACE(
        TRANSLATE(
          LOWER(COALESCE(name, '')),
          'àáâãäåèéêëìíîïòóôõöùúûüýÿñçÀÁÂÃÄÅÈÉÊËÌÍÎÏÒÓÔÕÖÙÚÛÜÝŸÑÇ',
          'aaaaaaeeeeiiiioooooouuuuyyncaaaaaaeeeeiiiioooooouuuuyync'
        ),
        '[^a-z0-9]+', '-', 'g'
      ),
      '^-+|-+$', '', 'g'
    ),
    '-{2,}', '-', 'g'
  )
)
WHERE (slug IS NULL OR TRIM(slug) = '') AND name IS NOT NULL AND TRIM(name) != '';

-- 4. Para produtos sem nome (edge case), gerar slug a partir do ID
UPDATE products
SET slug = 'produto-' || LEFT(id::TEXT, 8)
WHERE slug IS NULL OR TRIM(slug) = '';

-- 5. Verificação final
DO $$
DECLARE
  total INTEGER;
  with_slug INTEGER;
  without_slug INTEGER;
BEGIN
  SELECT COUNT(*), COUNT(NULLIF(TRIM(slug), '')) INTO total, with_slug FROM products;
  without_slug := total - with_slug;
  IF without_slug > 0 THEN
    RAISE EXCEPTION 'Ainda existem % produtos sem slug. Abortando.', without_slug;
  END IF;
  RAISE NOTICE 'Migration 3 concluída: % produtos, todos com slug.', total;
END $$;

COMMIT;
