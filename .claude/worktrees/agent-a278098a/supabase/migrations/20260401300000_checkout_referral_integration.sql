-- =====================================================
-- Checkout referral integration
-- 1. Add buyer_discount_percent to affiliate_tiers
-- 2. Add custom_discount_rate to affiliate_profiles
-- 3. Update trigger to protect custom_discount_rate
-- =====================================================

-- 1. Buyer discount column on tiers
ALTER TABLE affiliate_tiers
  ADD COLUMN IF NOT EXISTS buyer_discount_percent NUMERIC(5,2) NOT NULL DEFAULT 0;

UPDATE affiliate_tiers SET buyer_discount_percent = 5 WHERE name = 'Bronze';
UPDATE affiliate_tiers SET buyer_discount_percent = 7 WHERE name = 'Prata';
UPDATE affiliate_tiers SET buyer_discount_percent = 10 WHERE name = 'Ouro';

-- 2. Custom discount rate on profiles (for influencers/partners)
ALTER TABLE affiliate_profiles
  ADD COLUMN IF NOT EXISTS custom_discount_rate NUMERIC(5,2) NULL
  CHECK (custom_discount_rate <= 15);

-- 3. Update trigger to also protect custom_discount_rate
CREATE OR REPLACE FUNCTION protect_affiliate_profile_columns()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
BEGIN
  IF COALESCE(current_setting('request.jwt.claim.role', true), '') = 'service_role' THEN
    RETURN NEW;
  END IF;
  IF current_setting('request.jwt.claim.role', true) IS NULL THEN
    RETURN NEW;
  END IF;

  IF NEW.status IS DISTINCT FROM OLD.status THEN
    RAISE EXCEPTION 'Cannot modify status';
  END IF;
  IF NEW.balance IS DISTINCT FROM OLD.balance THEN
    RAISE EXCEPTION 'Cannot modify balance';
  END IF;
  IF NEW.pending_balance IS DISTINCT FROM OLD.pending_balance THEN
    RAISE EXCEPTION 'Cannot modify pending_balance';
  END IF;
  IF NEW.total_sales_count IS DISTINCT FROM OLD.total_sales_count THEN
    RAISE EXCEPTION 'Cannot modify total_sales_count';
  END IF;
  IF NEW.total_sales_amount IS DISTINCT FROM OLD.total_sales_amount THEN
    RAISE EXCEPTION 'Cannot modify total_sales_amount';
  END IF;
  IF NEW.tier_id IS DISTINCT FROM OLD.tier_id THEN
    RAISE EXCEPTION 'Cannot modify tier_id';
  END IF;
  IF NEW.custom_commission_rate IS DISTINCT FROM OLD.custom_commission_rate THEN
    RAISE EXCEPTION 'Cannot modify custom_commission_rate';
  END IF;
  IF NEW.custom_discount_rate IS DISTINCT FROM OLD.custom_discount_rate THEN
    RAISE EXCEPTION 'Cannot modify custom_discount_rate';
  END IF;
  IF NEW.approved_at IS DISTINCT FROM OLD.approved_at THEN
    RAISE EXCEPTION 'Cannot modify approved_at';
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_protect_affiliate_profile ON affiliate_profiles;

CREATE TRIGGER trg_protect_affiliate_profile
  BEFORE UPDATE ON affiliate_profiles
  FOR EACH ROW
  EXECUTE FUNCTION protect_affiliate_profile_columns();
