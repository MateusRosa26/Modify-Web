-- =====================================================
-- Referral V3: Two-program model (Affiliates + Client Referrals)
--
-- Changes:
--   1. Add referral_code and referral_count to users
--   2. Migrate referred_by FK from affiliate_profiles(id) to users(id)
--   3. Create user_milestone_rewards table
--   4. Update milestone seed (required_referrals 3 → 1)
--   5. Drop buyer_discount_percent from affiliate_tiers
--   6. Backfill referral_code for existing clients
--   7. Backfill referral_count for existing referrers
--   8. Create partial index on users(referral_code)
-- =====================================================

-- =====================================================
-- 1. Add referral_code and referral_count to users
-- =====================================================
ALTER TABLE users ADD COLUMN IF NOT EXISTS referral_code VARCHAR(20) UNIQUE;
ALTER TABLE users ADD COLUMN IF NOT EXISTS referral_count INTEGER NOT NULL DEFAULT 0;

-- =====================================================
-- 2. Migrate referred_by FK: affiliate_profiles(id) → users(id)
--    Current referred_by stores affiliate_profiles.id;
--    we need to convert it to the corresponding users.id
--    (via affiliate_profiles.user_id)
-- =====================================================
DO $$
BEGIN
  -- 2a. Migrate existing data: convert affiliate_profiles.id → users.id
  UPDATE users u
  SET referred_by = ap.user_id
  FROM affiliate_profiles ap
  WHERE u.referred_by = ap.id
    AND u.referred_by IS NOT NULL;

  -- 2b. Drop the old FK constraint (find it dynamically)
  IF EXISTS (
    SELECT 1 FROM information_schema.table_constraints
    WHERE table_name = 'users'
      AND constraint_type = 'FOREIGN KEY'
      AND constraint_name IN (
        SELECT constraint_name FROM information_schema.key_column_usage
        WHERE table_name = 'users' AND column_name = 'referred_by'
      )
  ) THEN
    EXECUTE (
      SELECT 'ALTER TABLE users DROP CONSTRAINT ' || constraint_name
      FROM information_schema.table_constraints tc
      JOIN information_schema.key_column_usage kcu
        ON tc.constraint_name = kcu.constraint_name
        AND tc.table_schema = kcu.table_schema
      WHERE tc.table_name = 'users'
        AND tc.constraint_type = 'FOREIGN KEY'
        AND kcu.column_name = 'referred_by'
      LIMIT 1
    );
  END IF;

  -- 2c. Add new FK pointing to users(id)
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.table_constraints tc
    JOIN information_schema.key_column_usage kcu
      ON tc.constraint_name = kcu.constraint_name
      AND tc.table_schema = kcu.table_schema
    JOIN information_schema.constraint_column_usage ccu
      ON tc.constraint_name = ccu.constraint_name
      AND tc.table_schema = ccu.table_schema
    WHERE tc.table_name = 'users'
      AND tc.constraint_type = 'FOREIGN KEY'
      AND kcu.column_name = 'referred_by'
      AND ccu.table_name = 'users'
      AND ccu.column_name = 'id'
  ) THEN
    ALTER TABLE users ADD CONSTRAINT fk_users_referred_by
      FOREIGN KEY (referred_by) REFERENCES users(id);
  END IF;
END $$;

-- =====================================================
-- 3. Create user_milestone_rewards table
-- =====================================================
CREATE TABLE IF NOT EXISTS user_milestone_rewards (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES users(id),
  milestone_id UUID NOT NULL REFERENCES referral_milestones(id),
  coupon_id UUID NOT NULL REFERENCES coupons(id),
  created_at TIMESTAMPTZ DEFAULT now(),
  UNIQUE (user_id, milestone_id)
);

ALTER TABLE user_milestone_rewards ENABLE ROW LEVEL SECURITY;

-- SELECT own rows for authenticated users
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE tablename = 'user_milestone_rewards'
      AND policyname = 'user_milestone_rewards_select_own'
  ) THEN
    CREATE POLICY user_milestone_rewards_select_own
      ON user_milestone_rewards
      FOR SELECT
      TO authenticated
      USING (user_id = auth.uid());
  END IF;
END $$;

-- INSERT for service_role only
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE tablename = 'user_milestone_rewards'
      AND policyname = 'user_milestone_rewards_insert_service'
  ) THEN
    CREATE POLICY user_milestone_rewards_insert_service
      ON user_milestone_rewards
      FOR INSERT
      TO service_role
      WITH CHECK (true);
  END IF;
END $$;

-- =====================================================
-- 4. Update milestone seed: required_referrals 3 → 1
-- =====================================================
UPDATE referral_milestones
SET required_referrals = 1
WHERE required_referrals = 3;

-- =====================================================
-- 5. Drop buyer_discount_percent from affiliate_tiers
-- =====================================================
ALTER TABLE affiliate_tiers
  DROP COLUMN IF EXISTS buyer_discount_percent;

-- =====================================================
-- 6. Backfill referral_code for ALL existing clients
--    Code format: first 4 chars of first_name (uppercase,
--    accents stripped, non-alpha removed, padded with 'X')
--    + 4 random digits. Retry loop for uniqueness.
-- =====================================================
DO $$
DECLARE
  _rec RECORD;
  _base TEXT;
  _clean TEXT;
  _code TEXT;
  _attempts INT;
BEGIN
  FOR _rec IN
    SELECT id, COALESCE(first_name, '') AS first_name
    FROM users
    WHERE referral_code IS NULL
  LOOP
    -- Strip accents using unaccent-like transliteration
    _clean := translate(
      upper(COALESCE(_rec.first_name, '')),
      'ÀÁÂÃÄÅÈÉÊËÌÍÎÏÒÓÔÕÖÙÚÛÜÇÑ',
      'AAAAAAEEEEIIIIOOOOOOUUUUCN'
    );
    -- Remove non-alpha characters
    _clean := regexp_replace(_clean, '[^A-Z]', '', 'g');
    -- Pad to 4 chars, take first 4
    _base := left(_clean || 'XXXX', 4);

    _attempts := 0;
    LOOP
      _code := _base || lpad(floor(random() * 10000)::text, 4, '0');
      _attempts := _attempts + 1;

      -- Check uniqueness against both users.referral_code and affiliate_profiles.referral_code
      IF NOT EXISTS (SELECT 1 FROM users WHERE referral_code = _code)
         AND NOT EXISTS (SELECT 1 FROM affiliate_profiles WHERE referral_code = _code)
      THEN
        UPDATE users SET referral_code = _code WHERE id = _rec.id;
        EXIT;
      END IF;

      -- Safety valve
      IF _attempts > 100 THEN
        RAISE EXCEPTION 'Falha ao gerar código de referência único para o usuário %', _rec.id;
      END IF;
    END LOOP;
  END LOOP;
END $$;

-- =====================================================
-- 7. Backfill referral_count for existing referrers
--    Count distinct referred users who have at least one
--    paid order, excluding referrers who are approved affiliates.
-- =====================================================
DO $$
BEGIN
  UPDATE users u
  SET referral_count = sub.cnt
  FROM (
    SELECT
      referred.referred_by AS referrer_id,
      COUNT(DISTINCT referred.id) AS cnt
    FROM users referred
    WHERE referred.referred_by IS NOT NULL
      -- The referred user must have at least one paid order
      AND EXISTS (
        SELECT 1 FROM orders o
        WHERE o.user_id = referred.id
          AND o.payment_status = 'PAID'
      )
    GROUP BY referred.referred_by
  ) sub
  WHERE u.id = sub.referrer_id
    -- Exclude approved affiliates (they use the affiliate program)
    AND NOT EXISTS (
      SELECT 1 FROM affiliate_profiles ap
      WHERE ap.user_id = u.id
        AND ap.status = 'approved'
    );
END $$;

-- =====================================================
-- 8. Partial index on users(referral_code)
-- =====================================================
CREATE INDEX IF NOT EXISTS idx_users_referral_code
  ON users(referral_code)
  WHERE referral_code IS NOT NULL;
