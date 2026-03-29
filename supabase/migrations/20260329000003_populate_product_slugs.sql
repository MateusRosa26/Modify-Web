-- ============================================================
-- Migration 3: Popular slugs de produtos que ainda não têm
-- ============================================================

BEGIN;

-- 1. Remover TODAS as constraints UNIQUE que existam no campo slug
-- (busca dinamicamente — não depende do nome da constraint)
DO $$
DECLARE
  constraint_name TEXT;
BEGIN
  FOR constraint_name IN
    SELECT con.conname
    FROM pg_constraint con
    JOIN pg_attribute att ON att.attnum = ANY(con.conkey)
      AND att.attrelid = con.conrelid
    WHERE con.conrelid = 'products'::regclass
      AND att.attname = 'slug'
      AND con.contype = 'u'  -- 'u' = UNIQUE constraint
  LOOP
    RAISE NOTICE 'Removendo constraint UNIQUE no slug: %', constraint_name;
    EXECUTE format('ALTER TABLE products DROP CONSTRAINT %I', constraint_name);
  END LOOP;
END $$;

-- 2. Também remover indexes UNIQUE no slug (podem existir sem constraint)
DO $$
DECLARE
  index_name TEXT;
BEGIN
  FOR index_name IN
    SELECT i.relname
    FROM pg_index ix
    JOIN pg_class i ON i.oid = ix.indexrelid
    JOIN pg_attribute a ON a.attrelid = ix.indrelid AND a.attnum = ANY(ix.indkey)
    WHERE ix.indrelid = 'products'::regclass
      AND a.attname = 'slug'
      AND ix.indisunique = true
      AND NOT ix.indisprimary
  LOOP
    RAISE NOTICE 'Removendo index UNIQUE no slug: %', index_name;
    EXECUTE format('DROP INDEX IF EXISTS %I', index_name);
  END LOOP;
END $$;

-- 3. Contar quantos produtos estão sem slug (antes)
DO $$
DECLARE
  missing_count INTEGER;
BEGIN
  SELECT COUNT(*) INTO missing_count FROM products WHERE slug IS NULL OR TRIM(slug) = '';
  RAISE NOTICE 'Produtos sem slug antes da migration: %', missing_count;
END $$;

-- 4. Popular slug a partir do nome do produto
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

-- 5. Para produtos sem nome (edge case), gerar slug a partir do ID
UPDATE products
SET slug = 'produto-' || LEFT(id::TEXT, 8)
WHERE slug IS NULL OR TRIM(slug) = '';

-- 6. Verificação final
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
