-- Adicionar coluna short_id à tabela products
ALTER TABLE products ADD COLUMN IF NOT EXISTS short_id CHAR(8);

-- pgcrypto extension necessária para digest()
CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- Popular short_id para todos os produtos existentes usando SHA-256 truncado
UPDATE products
SET short_id = LEFT(ENCODE(DIGEST(id::TEXT, 'sha256'), 'hex'), 8)
WHERE short_id IS NULL;

-- Tornar NOT NULL após popular
ALTER TABLE products ALTER COLUMN short_id SET NOT NULL;

-- Unique constraint para detectar colisões
ALTER TABLE products ADD CONSTRAINT products_short_id_unique UNIQUE (short_id);

-- Index para lookup rápido
CREATE INDEX IF NOT EXISTS idx_products_short_id ON products(short_id);

-- Trigger para gerar short_id automaticamente em novos inserts
CREATE OR REPLACE FUNCTION generate_product_short_id()
RETURNS TRIGGER AS $$
BEGIN
  IF NEW.short_id IS NULL THEN
    NEW.short_id := LEFT(ENCODE(DIGEST(NEW.id::TEXT, 'sha256'), 'hex'), 8);
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trg_product_short_id ON products;
CREATE TRIGGER trg_product_short_id
  BEFORE INSERT ON products
  FOR EACH ROW
  EXECUTE FUNCTION generate_product_short_id();
