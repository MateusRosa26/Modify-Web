-- Migration: allow free_shipping discount_type in coupons table
-- Drops any existing CHECK constraint on discount_type and adds one that includes 'free_shipping'.

DO $$
DECLARE
  _con RECORD;
BEGIN
  -- Find and drop any CHECK constraint that references discount_type on the coupons table
  FOR _con IN
    SELECT con.conname
    FROM pg_constraint con
    JOIN pg_class rel ON rel.oid = con.conrelid
    JOIN pg_namespace nsp ON nsp.oid = rel.relnamespace
    WHERE rel.relname = 'coupons'
      AND nsp.nspname = 'public'
      AND con.contype = 'c'
      AND pg_get_constraintdef(con.oid) ILIKE '%discount_type%'
  LOOP
    EXECUTE format('ALTER TABLE public.coupons DROP CONSTRAINT %I', _con.conname);
  END LOOP;
END
$$;

ALTER TABLE public.coupons
  ADD CONSTRAINT coupons_discount_type_check
  CHECK (discount_type IN ('percentage', 'fixed', 'free_shipping'));

-- Allow discount_value = 0 only for free_shipping; percentage/fixed still require > 0
ALTER TABLE public.coupons DROP CONSTRAINT IF EXISTS coupons_discount_value_check;

ALTER TABLE public.coupons
  ADD CONSTRAINT coupons_discount_value_check
  CHECK (
    discount_value >= 0
    AND (discount_type = 'free_shipping' OR discount_value > 0)
  );
