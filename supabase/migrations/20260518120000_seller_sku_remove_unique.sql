-- supabase/migrations/20260518120000_seller_sku_remove_unique.sql
--
-- Remove 12 UNIQUE constraints duplicadas e 1 índice nu em products.sku.
-- SKU passa a ser campo livre — products.id (uuid) e products.short_id
-- continuam garantindo unicidade técnica.
--
-- 12 das 13 entradas são CONSTRAINTS (não índices avulsos), por isso
-- precisam ser dropadas via ALTER TABLE DROP CONSTRAINT.
-- Apenas products_sku é índice nu (sem constraint), usa DROP INDEX.

BEGIN;

ALTER TABLE public.products
  DROP CONSTRAINT IF EXISTS products_sku_key,
  DROP CONSTRAINT IF EXISTS products_sku_key11,
  DROP CONSTRAINT IF EXISTS products_sku_key12,
  DROP CONSTRAINT IF EXISTS products_sku_key13,
  DROP CONSTRAINT IF EXISTS products_sku_key14,
  DROP CONSTRAINT IF EXISTS products_sku_key15,
  DROP CONSTRAINT IF EXISTS products_sku_key16,
  DROP CONSTRAINT IF EXISTS products_sku_key17,
  DROP CONSTRAINT IF EXISTS products_sku_key18,
  DROP CONSTRAINT IF EXISTS products_sku_key19,
  DROP CONSTRAINT IF EXISTS products_sku_key20,
  DROP CONSTRAINT IF EXISTS products_sku_key21;

DROP INDEX IF EXISTS public.products_sku;

CREATE INDEX IF NOT EXISTS products_seller_sku_idx
  ON public.products (seller_id, sku)
  WHERE sku IS NOT NULL;

COMMIT;
