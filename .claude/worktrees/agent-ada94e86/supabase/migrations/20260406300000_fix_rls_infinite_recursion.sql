-- =====================================================
-- Fix: infinite recursion detected in policy for relation "users"
--
-- Root cause: RLS policies on affiliate tables do
--   EXISTS (SELECT 1 FROM users WHERE id = auth.uid() AND user_type = 'ADMIN')
-- The "users" table itself has RLS policies that reference "users",
-- creating an infinite evaluation loop.
--
-- Solution: Create a SECURITY DEFINER function that bypasses RLS
-- to check admin status, then replace all direct "users" table
-- queries in RLS policies and RPCs with this function.
-- =====================================================

-- Step 1: Create the admin check function (bypasses RLS)
CREATE OR REPLACE FUNCTION public.is_admin()
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.users
    WHERE id = auth.uid() AND user_type = 'ADMIN'
  );
$$;

-- Restrict execution to authenticated users only
REVOKE ALL ON FUNCTION public.is_admin() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.is_admin() TO authenticated;
GRANT EXECUTE ON FUNCTION public.is_admin() TO service_role;

-- =====================================================
-- Step 2: Replace all RLS policies that query "users" table
-- =====================================================

-- === affiliate_tiers ===
DROP POLICY IF EXISTS "affiliate_tiers_admin_insert" ON affiliate_tiers;
CREATE POLICY "affiliate_tiers_admin_insert"
  ON affiliate_tiers FOR INSERT
  WITH CHECK (public.is_admin());

DROP POLICY IF EXISTS "affiliate_tiers_admin_update" ON affiliate_tiers;
CREATE POLICY "affiliate_tiers_admin_update"
  ON affiliate_tiers FOR UPDATE
  USING (public.is_admin());

-- === affiliate_profiles ===
DROP POLICY IF EXISTS "affiliate_profiles_select_admin" ON affiliate_profiles;
CREATE POLICY "affiliate_profiles_select_admin"
  ON affiliate_profiles FOR SELECT
  USING (public.is_admin());

DROP POLICY IF EXISTS "affiliate_profiles_update_admin" ON affiliate_profiles;
CREATE POLICY "affiliate_profiles_update_admin"
  ON affiliate_profiles FOR UPDATE
  USING (public.is_admin());

-- === affiliate_commissions ===
DROP POLICY IF EXISTS "affiliate_commissions_select_admin" ON affiliate_commissions;
CREATE POLICY "affiliate_commissions_select_admin"
  ON affiliate_commissions FOR SELECT
  USING (public.is_admin());

-- === affiliate_withdrawals ===
DROP POLICY IF EXISTS "affiliate_withdrawals_select_admin" ON affiliate_withdrawals;
CREATE POLICY "affiliate_withdrawals_select_admin"
  ON affiliate_withdrawals FOR SELECT
  USING (public.is_admin());

DROP POLICY IF EXISTS "affiliate_withdrawals_update_admin" ON affiliate_withdrawals;
CREATE POLICY "affiliate_withdrawals_update_admin"
  ON affiliate_withdrawals FOR UPDATE
  USING (public.is_admin());

-- === referral_tracking ===
DROP POLICY IF EXISTS "referral_tracking_select_admin" ON referral_tracking;
CREATE POLICY "referral_tracking_select_admin"
  ON referral_tracking FOR SELECT
  USING (public.is_admin());

-- === referral_milestones ===
DROP POLICY IF EXISTS "referral_milestones_admin_insert" ON referral_milestones;
CREATE POLICY "referral_milestones_admin_insert"
  ON referral_milestones FOR INSERT
  WITH CHECK (public.is_admin());

DROP POLICY IF EXISTS "referral_milestones_admin_update" ON referral_milestones;
CREATE POLICY "referral_milestones_admin_update"
  ON referral_milestones FOR UPDATE
  USING (public.is_admin());

-- === referral_milestone_rewards ===
DROP POLICY IF EXISTS "referral_milestone_rewards_select_admin" ON referral_milestone_rewards;
CREATE POLICY "referral_milestone_rewards_select_admin"
  ON referral_milestone_rewards FOR SELECT
  USING (public.is_admin());

-- === referral_codes (from fix_referral_codes_admin_rls migration) ===
DROP POLICY IF EXISTS "referral_codes_admin_insert" ON referral_codes;
CREATE POLICY "referral_codes_admin_insert"
  ON referral_codes FOR INSERT
  WITH CHECK (public.is_admin());

DROP POLICY IF EXISTS "referral_codes_admin_update" ON referral_codes;
CREATE POLICY "referral_codes_admin_update"
  ON referral_codes FOR UPDATE
  USING (public.is_admin());

-- =====================================================
-- Step 3: Fix RPCs that query "users" table directly
-- =====================================================

-- protect_affiliate_profile_columns trigger function
CREATE OR REPLACE FUNCTION protect_affiliate_profile_columns()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  _is_admin BOOLEAN := false;
BEGIN
  -- Service role bypasses (edge functions)
  IF COALESCE(current_setting('request.jwt.claim.role', true), '') = 'service_role' THEN
    RETURN NEW;
  END IF;

  -- Outside Supabase request context (migrations, direct SQL)
  IF current_setting('request.jwt.claim.role', true) IS NULL THEN
    RETURN NEW;
  END IF;

  -- Admin users bypass (uses is_admin() to avoid RLS recursion)
  _is_admin := public.is_admin();

  IF _is_admin THEN
    RETURN NEW;
  END IF;

  -- For non-admin authenticated users, block sensitive column changes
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

-- admin_process_withdrawal_rejection RPC
CREATE OR REPLACE FUNCTION admin_process_withdrawal_rejection(
  p_withdrawal_id UUID,
  p_reason TEXT,
  p_admin_id UUID
)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  v_is_admin BOOLEAN;
  v_affiliate_id UUID;
  v_amount NUMERIC;
  v_status TEXT;
BEGIN
  -- Use is_admin() to avoid RLS recursion
  v_is_admin := public.is_admin();
  IF NOT v_is_admin THEN
    RAISE EXCEPTION 'Apenas administradores podem processar rejeicoes';
  END IF;

  SELECT affiliate_id, amount, status INTO v_affiliate_id, v_amount, v_status
  FROM affiliate_withdrawals
  WHERE id = p_withdrawal_id
  FOR UPDATE;

  IF v_affiliate_id IS NULL THEN
    RAISE EXCEPTION 'Solicitacao de saque nao encontrada';
  END IF;

  IF v_status <> 'requested' THEN
    RAISE EXCEPTION 'Solicitacao ja foi processada';
  END IF;

  -- Reject withdrawal and refund balance
  UPDATE affiliate_withdrawals
  SET status = 'rejected',
      rejection_reason = p_reason,
      processed_at = NOW(),
      processed_by = auth.uid()
  WHERE id = p_withdrawal_id;

  UPDATE affiliate_profiles
  SET balance = balance + v_amount
  WHERE id = v_affiliate_id;
END;
$$;
