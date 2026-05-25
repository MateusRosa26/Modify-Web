-- Phase 1: Add genders (text[]) + primary_gender columns alongside existing gender column.
-- The old gender column is kept for backward compatibility during code deploy.
-- Phase 2 (after code deploy) will drop the gender column.

-- Step 1: Add new columns
ALTER TABLE products ADD COLUMN IF NOT EXISTS genders text[] DEFAULT '{}';
ALTER TABLE products ADD COLUMN IF NOT EXISTS primary_gender text;

-- Step 2: Populate from existing gender column
UPDATE products
SET genders = CASE
    WHEN gender = 'UNISEX' THEN ARRAY['FEMININO', 'MASCULINO']
    WHEN gender IS NOT NULL THEN ARRAY[gender]
    ELSE '{}'
  END,
  primary_gender = CASE
    WHEN gender = 'UNISEX' THEN 'FEMININO'
    WHEN gender IS NOT NULL THEN gender
    ELSE NULL
  END;

-- Step 3: Constraints on new columns
ALTER TABLE products ADD CONSTRAINT chk_genders
  CHECK (genders <@ ARRAY['FEMININO', 'MASCULINO']::text[]);
ALTER TABLE products ADD CONSTRAINT chk_primary_gender
  CHECK (primary_gender IS NULL OR primary_gender IN ('FEMININO', 'MASCULINO'));
ALTER TABLE products ADD CONSTRAINT chk_primary_in_genders
  CHECK (primary_gender IS NULL OR primary_gender = ANY(genders));

-- Step 4: GIN index for array containment queries (@>)
CREATE INDEX IF NOT EXISTS idx_products_genders ON products USING GIN (genders);
