-- =====================================================
-- FIX: Referral security hardening
-- 1. Prevent referral_tracking spam (unique visitor+code)
-- 2. Restrict affiliate_profiles owner updates via trigger
-- =====================================================

-- 1. Prevent duplicate tracking rows for same visitor + code
CREATE UNIQUE INDEX IF NOT EXISTS idx_referral_tracking_unique_visit
  ON referral_tracking (referral_code, visitor_id);

-- 2. Trigger to prevent owners from modifying sensitive affiliate_profiles columns
-- Only admin (via service role) can change: status, balance, pending_balance,
-- total_sales_count, total_sales_amount, tier_id, custom_commission_rate, approved_at
CREATE OR REPLACE FUNCTION protect_affiliate_profile_columns()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
BEGIN
  -- Service role bypasses this trigger (used by edge functions and admin)
  -- In Supabase, service_role requests have request.jwt.claim.role = 'service_role'
  -- When no JWT is present (e.g. direct DB access), the setting is empty
  IF COALESCE(current_setting('request.jwt.claim.role', true), '') = 'service_role' THEN
    RETURN NEW;
  END IF;
  -- Also allow if running outside of a Supabase request context (migrations, direct SQL)
  IF current_setting('request.jwt.claim.role', true) IS NULL THEN
    RETURN NEW;
  END IF;

  -- For non-service-role updates, prevent changes to sensitive columns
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
