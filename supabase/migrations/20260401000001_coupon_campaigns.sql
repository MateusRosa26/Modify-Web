-- Migration: coupon_campaigns
-- Adds 4 tables to support coupon campaign dispatch:
--   coupon_campaigns   → campanha pai (vinculada ao vendedor)
--   coupon_codes       → códigos individuais por cliente
--   campaign_usage     → registro de uso de código
--   coupon_email_log   → anti-spam de envios de e-mail

-- ──────────────────────────────────────────────
-- 1. coupon_campaigns
-- ──────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS coupon_campaigns (
  id                   uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  seller_id            uuid NOT NULL REFERENCES seller_profiles(id) ON DELETE CASCADE,
  code_prefix          text,
  discount_type        text NOT NULL CHECK (discount_type IN ('percentage', 'fixed', 'free_shipping')),
  discount_value       numeric NOT NULL DEFAULT 0,
  min_purchase_amount  numeric,
  max_discount_amount  numeric,
  valid_from           timestamptz NOT NULL DEFAULT now(),
  valid_until          timestamptz,
  source_type          text NOT NULL CHECK (source_type IN ('insight', 'segment', 'manual')),
  source_key           text,
  target_segment_keys  text[] NOT NULL DEFAULT '{}',
  total_codes          integer NOT NULL DEFAULT 0,
  used_codes           integer NOT NULL DEFAULT 0,
  is_active            boolean NOT NULL DEFAULT true,
  dispatch_status      text NOT NULL DEFAULT 'pending' CHECK (dispatch_status IN ('pending', 'dispatching', 'completed', 'failed')),
  created_at           timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_coupon_campaigns_seller_id
  ON coupon_campaigns(seller_id);

CREATE INDEX IF NOT EXISTS idx_coupon_campaigns_dispatch_status
  ON coupon_campaigns(dispatch_status);

-- ──────────────────────────────────────────────
-- 2. coupon_codes
-- ──────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS coupon_codes (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  campaign_id     uuid NOT NULL REFERENCES coupon_campaigns(id) ON DELETE CASCADE,
  code            text NOT NULL UNIQUE,
  customer_id     uuid,
  status          text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'sent', 'used', 'expired')),
  email_sent_at   timestamptz,
  used_at         timestamptz,
  order_id        uuid,
  discount_amount numeric,
  created_at      timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_coupon_codes_campaign_status
  ON coupon_codes(campaign_id, status);

CREATE INDEX IF NOT EXISTS idx_coupon_codes_customer_status
  ON coupon_codes(customer_id, status);

-- ──────────────────────────────────────────────
-- 3. campaign_usage
-- ──────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS campaign_usage (
  id               uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  coupon_code_id   uuid NOT NULL REFERENCES coupon_codes(id) ON DELETE CASCADE,
  campaign_id      uuid NOT NULL REFERENCES coupon_campaigns(id) ON DELETE CASCADE,
  order_id         uuid NOT NULL,
  user_id          uuid NOT NULL,
  original_amount  numeric NOT NULL DEFAULT 0,
  discount_amount  numeric NOT NULL DEFAULT 0,
  final_amount     numeric NOT NULL DEFAULT 0,
  used_at          timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_campaign_usage_campaign_id
  ON campaign_usage(campaign_id);

-- ──────────────────────────────────────────────
-- 4. coupon_email_log
-- ──────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS coupon_email_log (
  id           uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  customer_id  uuid NOT NULL,
  campaign_id  uuid NOT NULL REFERENCES coupon_campaigns(id) ON DELETE CASCADE,
  seller_id    uuid NOT NULL REFERENCES seller_profiles(id) ON DELETE CASCADE,
  sent_at      timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_coupon_email_log_customer_sent_at
  ON coupon_email_log(customer_id, sent_at DESC);

-- ──────────────────────────────────────────────
-- 5. Trigger: incrementa used_codes na campanha
-- ──────────────────────────────────────────────
CREATE OR REPLACE FUNCTION increment_campaign_used_codes()
RETURNS TRIGGER AS $$
BEGIN
  IF NEW.status = 'used' AND (OLD.status IS NULL OR OLD.status != 'used') THEN
    UPDATE coupon_campaigns SET used_codes = used_codes + 1 WHERE id = NEW.campaign_id;
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

DROP TRIGGER IF EXISTS trg_campaign_used_codes ON coupon_codes;

CREATE TRIGGER trg_campaign_used_codes
AFTER INSERT OR UPDATE OF status ON coupon_codes
FOR EACH ROW EXECUTE FUNCTION increment_campaign_used_codes();

-- ──────────────────────────────────────────────
-- 6. Row Level Security
-- ──────────────────────────────────────────────

ALTER TABLE coupon_campaigns   ENABLE ROW LEVEL SECURITY;
ALTER TABLE coupon_codes       ENABLE ROW LEVEL SECURITY;
ALTER TABLE campaign_usage     ENABLE ROW LEVEL SECURITY;
ALTER TABLE coupon_email_log   ENABLE ROW LEVEL SECURITY;

-- coupon_campaigns: vendedor lê as próprias campanhas
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies WHERE tablename = 'coupon_campaigns' AND policyname = 'seller_read_own_campaigns'
  ) THEN
    EXECUTE $policy$
      CREATE POLICY "seller_read_own_campaigns" ON coupon_campaigns
        FOR SELECT TO authenticated
        USING (
          seller_id = (SELECT id FROM seller_profiles WHERE user_id = auth.uid())
        );
    $policy$;
  END IF;
END $$;

-- coupon_campaigns: vendedor cria campanhas para si
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies WHERE tablename = 'coupon_campaigns' AND policyname = 'seller_create_own_campaigns'
  ) THEN
    EXECUTE $policy$
      CREATE POLICY "seller_create_own_campaigns" ON coupon_campaigns
        FOR INSERT TO authenticated
        WITH CHECK (
          seller_id = (SELECT id FROM seller_profiles WHERE user_id = auth.uid())
        );
    $policy$;
  END IF;
END $$;

-- coupon_campaigns: vendedor atualiza as próprias campanhas
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies WHERE tablename = 'coupon_campaigns' AND policyname = 'seller_update_own_campaigns'
  ) THEN
    EXECUTE $policy$
      CREATE POLICY "seller_update_own_campaigns" ON coupon_campaigns
        FOR UPDATE TO authenticated
        USING (
          seller_id = (SELECT id FROM seller_profiles WHERE user_id = auth.uid())
        );
    $policy$;
  END IF;
END $$;

-- coupon_codes: vendedor lê códigos das próprias campanhas
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies WHERE tablename = 'coupon_codes' AND policyname = 'seller_read_own_coupon_codes'
  ) THEN
    EXECUTE $policy$
      CREATE POLICY "seller_read_own_coupon_codes" ON coupon_codes
        FOR SELECT TO authenticated
        USING (
          campaign_id IN (
            SELECT id FROM coupon_campaigns
            WHERE seller_id = (SELECT id FROM seller_profiles WHERE user_id = auth.uid())
          )
        );
    $policy$;
  END IF;
END $$;

-- coupon_codes: comprador lê os próprios códigos
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies WHERE tablename = 'coupon_codes' AND policyname = 'buyer_read_own_coupon_codes'
  ) THEN
    EXECUTE $policy$
      CREATE POLICY "buyer_read_own_coupon_codes" ON coupon_codes
        FOR SELECT TO authenticated
        USING (
          customer_id = auth.uid()
        );
    $policy$;
  END IF;
END $$;

-- campaign_usage: vendedor lê uso das próprias campanhas
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies WHERE tablename = 'campaign_usage' AND policyname = 'seller_read_own_campaign_usage'
  ) THEN
    EXECUTE $policy$
      CREATE POLICY "seller_read_own_campaign_usage" ON campaign_usage
        FOR SELECT TO authenticated
        USING (
          campaign_id IN (
            SELECT id FROM coupon_campaigns
            WHERE seller_id = (SELECT id FROM seller_profiles WHERE user_id = auth.uid())
          )
        );
    $policy$;
  END IF;
END $$;

-- coupon_email_log: sem políticas públicas (acesso apenas por service_role)
