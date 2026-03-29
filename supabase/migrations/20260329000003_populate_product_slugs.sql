-- ============================================================
-- Migration 3: Popular slugs de produtos que ainda não têm
-- ============================================================

BEGIN;

-- 1. Contar quantos produtos estão sem slug (antes)
DO $$
DECLARE
  missing_count INTEGER;
BEGIN
  SELECT COUNT(*) INTO missing_count FROM products WHERE slug IS NULL OR TRIM(slug) = '';
  RAISE NOTICE 'Produtos sem slug antes da migration: %', missing_count;
END $$;

-- 2. Popular slug a partir do nome do produto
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

-- 3. Para produtos sem nome (edge case), gerar slug a partir do ID
UPDATE products
SET slug = 'produto-' || LEFT(id::TEXT, 8)
WHERE slug IS NULL OR TRIM(slug) = '';

-- 4. Verificação final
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
