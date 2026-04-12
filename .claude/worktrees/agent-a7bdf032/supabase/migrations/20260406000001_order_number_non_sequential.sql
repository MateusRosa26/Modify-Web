-- Migration: Replace sequential order_number with non-sequential format
-- Format: {3 letters from seller brand_name}-{6 alphanumeric chars}
-- Example: "Ateliê Luna" -> LUN-A7K3F9
-- Fallback prefix: MOD (when brand_name is null or too short)
-- Existing orders keep their current order_number (no backfill)

CREATE OR REPLACE FUNCTION generate_order_number()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
DECLARE
  v_brand_name TEXT;
  v_prefix     TEXT;
  v_clean      TEXT;
  v_code       TEXT;
  v_candidate  TEXT;
  -- Alphabet excluding ambiguous chars: 0/O, 1/I/L
  v_alphabet   TEXT := 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
  v_alpha_len  INT  := 30;
  i            INT;
BEGIN
  -- 1. Get brand_name from seller_profiles
  SELECT sp.brand_name INTO v_brand_name
  FROM seller_profiles sp
  WHERE sp.id = NEW.seller_id;

  -- 2. Build 3-letter prefix from brand_name
  -- Remove accents, special chars, spaces; keep only A-Z
  IF v_brand_name IS NOT NULL AND v_brand_name <> '' THEN
    v_clean := upper(unaccent(v_brand_name));
    v_clean := regexp_replace(v_clean, '[^A-Z]', '', 'g');
  ELSE
    v_clean := '';
  END IF;

  IF length(v_clean) >= 3 THEN
    v_prefix := left(v_clean, 3);
  ELSIF length(v_clean) = 2 THEN
    v_prefix := v_clean || 'X';
  ELSIF length(v_clean) = 1 THEN
    v_prefix := v_clean || 'XX';
  ELSE
    v_prefix := 'MOD';
  END IF;

  -- 3. Generate 6 random alphanumeric characters
  -- Retry in loop: handles both random collision and concurrent insert (unique violation)
  FOR attempt IN 1..20 LOOP
    v_code := '';
    FOR i IN 1..6 LOOP
      v_code := v_code || substr(v_alphabet, 1 + floor(random() * v_alpha_len)::int, 1);
    END LOOP;

    v_candidate := v_prefix || '-' || v_code;

    -- Try to claim this order_number; if another transaction took it, retry
    BEGIN
      -- Check if it already exists in committed data
      IF NOT EXISTS (SELECT 1 FROM orders WHERE order_number = v_candidate) THEN
        NEW.order_number := v_candidate;
        RETURN NEW;
      END IF;
    EXCEPTION
      WHEN unique_violation THEN
        -- Another concurrent insert claimed this exact code; retry with new random
        NULL;
    END;
  END LOOP;

  -- Absolute fallback after 20 attempts (30^6 = 729M combos, practically impossible)
  NEW.order_number := v_prefix || '-' || nextval('order_number_seq')::text;
  RETURN NEW;
END;
$$;
