-- ============================================================
-- Migration 2: Adicionar coluna slug em seller_profiles
--              + tabela slug_redirects
-- ============================================================

BEGIN;

-- =====================
-- PARTE A: seller slug
-- =====================

-- 1. Adicionar coluna (nullable inicialmente)
ALTER TABLE seller_profiles ADD COLUMN IF NOT EXISTS slug TEXT;

-- 2. Popular slug a partir do brand_name (para sellers que têm brand_name)
UPDATE seller_profiles
SET slug = LOWER(
  REGEXP_REPLACE(
    REGEXP_REPLACE(
      REGEXP_REPLACE(
        TRANSLATE(
          LOWER(COALESCE(brand_name, '')),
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
WHERE slug IS NULL AND brand_name IS NOT NULL AND TRIM(brand_name) != '';

-- 3. Para sellers sem brand_name ou com brand_name vazio, gerar slug a partir do ID
UPDATE seller_profiles
SET slug = 'loja-' || LEFT(id::TEXT, 8)
WHERE slug IS NULL OR TRIM(slug) = '';

-- 4. Resolver duplicatas adicionando sufixo numérico
-- Identifica slugs duplicados e adiciona -2, -3, etc.
DO $$
DECLARE
  dup RECORD;
  seller RECORD;
  counter INTEGER;
BEGIN
  -- Para cada slug que aparece mais de uma vez
  FOR dup IN
    SELECT slug FROM seller_profiles GROUP BY slug HAVING COUNT(*) > 1
  LOOP
    counter := 1;
    -- Para cada seller com esse slug duplicado (exceto o primeiro)
    FOR seller IN
      SELECT id FROM seller_profiles
      WHERE slug = dup.slug
      ORDER BY created_at ASC
      OFFSET 1  -- pula o primeiro (mantém o slug original)
    LOOP
      counter := counter + 1;
      UPDATE seller_profiles
      SET slug = dup.slug || '-' || counter
      WHERE id = seller.id;
    END LOOP;
  END LOOP;
END $$;

-- 5. Verificar que não restam duplicatas
DO $$
DECLARE
  dup_count INTEGER;
BEGIN
  SELECT COUNT(*) INTO dup_count
  FROM (
    SELECT slug FROM seller_profiles GROUP BY slug HAVING COUNT(*) > 1
  ) duplicates;
  IF dup_count > 0 THEN
    RAISE EXCEPTION 'Ainda existem % slugs duplicados. Abortando.', dup_count;
  END IF;
END $$;

-- 6. Verificar que não restam NULLs ou vazios
DO $$
DECLARE
  missing_count INTEGER;
BEGIN
  SELECT COUNT(*) INTO missing_count
  FROM seller_profiles
  WHERE slug IS NULL OR TRIM(slug) = '';
  IF missing_count > 0 THEN
    RAISE EXCEPTION 'Ainda existem % sellers sem slug. Abortando.', missing_count;
  END IF;
END $$;

-- 7. Agora sim: constraints
ALTER TABLE seller_profiles ALTER COLUMN slug SET NOT NULL;
ALTER TABLE seller_profiles ADD CONSTRAINT seller_profiles_slug_unique UNIQUE (slug);
ALTER TABLE seller_profiles ADD CONSTRAINT seller_profiles_slug_min_length CHECK (LENGTH(TRIM(slug)) >= 3);

-- ============================
-- PARTE B: tabela slug_redirects
-- ============================

CREATE TABLE IF NOT EXISTS slug_redirects (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  old_slug TEXT NOT NULL,
  new_slug TEXT NOT NULL,
  entity_type TEXT NOT NULL CHECK (entity_type IN ('product', 'store')),
  entity_id UUID NOT NULL,
  created_at TIMESTAMPTZ DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_slug_redirects_lookup
  ON slug_redirects(entity_type, old_slug);

-- Verificação final
DO $$
DECLARE
  total INTEGER;
BEGIN
  SELECT COUNT(*) INTO total FROM seller_profiles;
  RAISE NOTICE 'Migration 2 concluída: % sellers, todos com slug único.', total;
END $$;

COMMIT;
