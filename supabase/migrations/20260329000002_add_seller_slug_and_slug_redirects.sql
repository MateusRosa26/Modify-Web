-- Adicionar coluna slug à tabela seller_profiles
ALTER TABLE seller_profiles ADD COLUMN IF NOT EXISTS slug TEXT;

-- Popular slug para todos os sellers existentes a partir do brand_name
UPDATE seller_profiles
SET slug = LOWER(
  REGEXP_REPLACE(
    REGEXP_REPLACE(
      REGEXP_REPLACE(
        TRANSLATE(
          LOWER(brand_name),
          'àáâãäåèéêëìíîïòóôõöùúûüýÿñç',
          'aaaaaaeeeeiiiioooooouuuuyync'
        ),
        '[^a-z0-9]+', '-', 'g'
      ),
      '^-+|-+$', '', 'g'
    ),
    '-{2,}', '-', 'g'
  )
)
WHERE slug IS NULL AND brand_name IS NOT NULL;

-- Tornar NOT NULL e UNIQUE após popular
ALTER TABLE seller_profiles ALTER COLUMN slug SET NOT NULL;
ALTER TABLE seller_profiles ADD CONSTRAINT seller_profiles_slug_unique UNIQUE (slug);

-- Index para lookup por slug
CREATE INDEX IF NOT EXISTS idx_seller_profiles_slug ON seller_profiles(slug);

-- Tabela de redirects de slugs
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
