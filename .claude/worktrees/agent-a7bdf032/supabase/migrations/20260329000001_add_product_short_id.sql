-- ============================================================
-- Migration 1: Adicionar coluna short_id à tabela products
-- Gera identificador curto (8 chars hex) a partir de SHA-256 do UUID
-- ============================================================

BEGIN;

-- 1. Garantir que pgcrypto está disponível (necessário para digest())
CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- 2. Adicionar coluna (nullable inicialmente para poder popular)
ALTER TABLE products ADD COLUMN IF NOT EXISTS short_id CHAR(8);

-- 3. Popular short_id para todos os produtos existentes
UPDATE products
SET short_id = LEFT(ENCODE(DIGEST(id::TEXT, 'sha256'), 'hex'), 8)
WHERE short_id IS NULL;

-- 4. Verificar que todos foram populados (deve retornar 0)
DO $$
DECLARE
  missing_count INTEGER;
BEGIN
  SELECT COUNT(*) INTO missing_count FROM products WHERE short_id IS NULL;
  IF missing_count > 0 THEN
    RAISE EXCEPTION 'Ainda existem % produtos sem short_id. Abortando.', missing_count;
  END IF;
END $$;

-- 5. Verificar colisões (deve retornar 0 linhas)
DO $$
DECLARE
  collision_count INTEGER;
BEGIN
  SELECT COUNT(*) INTO collision_count
  FROM (
    SELECT short_id FROM products GROUP BY short_id HAVING COUNT(*) > 1
  ) duplicates;
  IF collision_count > 0 THEN
    RAISE EXCEPTION 'Encontradas % colisões de short_id. Resolver manualmente antes de continuar.', collision_count;
  END IF;
END $$;

-- 6. Agora sim: tornar NOT NULL e adicionar UNIQUE constraint
-- (UNIQUE já cria um index automaticamente — não precisa de CREATE INDEX separado)
ALTER TABLE products ALTER COLUMN short_id SET NOT NULL;
ALTER TABLE products ADD CONSTRAINT products_short_id_unique UNIQUE (short_id);

-- 7. Trigger para gerar short_id automaticamente em novos inserts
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

-- 8. Verificação final
DO $$
DECLARE
  total INTEGER;
  with_short_id INTEGER;
BEGIN
  SELECT COUNT(*), COUNT(short_id) INTO total, with_short_id FROM products;
  RAISE NOTICE 'Migration 1 concluída: % produtos, todos com short_id.', total;
END $$;

COMMIT;
