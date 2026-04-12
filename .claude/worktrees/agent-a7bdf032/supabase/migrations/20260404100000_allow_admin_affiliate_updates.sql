-- =====================================================
-- Allow admin users to update protected affiliate_profiles columns.
-- The trigger previously only allowed service_role to modify
-- status, balance, tier_id, etc. Admin users (user_type='ADMIN')
-- need to approve/reject/suspend affiliates from the admin panel.
-- Also creates RPC for admin withdrawal processing (reject credits balance back).
-- =====================================================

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

  -- Admin users bypass (for approve/reject/suspend from admin panel)
  SELECT EXISTS(
    SELECT 1 FROM users WHERE id = auth.uid() AND user_type = 'ADMIN'
  ) INTO _is_admin;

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

-- Recreate trigger (function was replaced in-place, but ensure trigger exists)
DROP TRIGGER IF EXISTS trg_protect_affiliate_profile ON affiliate_profiles;
CREATE TRIGGER trg_protect_affiliate_profile
  BEFORE UPDATE ON affiliate_profiles
  FOR EACH ROW
  EXECUTE FUNCTION protect_affiliate_profile_columns();

-- =====================================================
-- RPC: admin_process_withdrawal_rejection
-- Atomically rejects a withdrawal and credits balance back.
-- Only admins can call this (SECURITY DEFINER + admin check).
-- =====================================================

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
  v_amount NUMERIC;
  v_affiliate_id UUID;
  v_is_admin BOOLEAN;
BEGIN
  -- Verify caller is admin
  SELECT EXISTS(
    SELECT 1 FROM users WHERE id = p_admin_id AND user_type = 'ADMIN'
  ) INTO v_is_admin;

  IF NOT v_is_admin THEN
    RAISE EXCEPTION 'Apenas administradores podem processar saques';
  END IF;

  -- Get withdrawal details
  SELECT amount, affiliate_id INTO v_amount, v_affiliate_id
  FROM affiliate_withdrawals
  WHERE id = p_withdrawal_id AND status = 'requested';

  IF v_affiliate_id IS NULL THEN
    RAISE EXCEPTION 'Saque nao encontrado ou ja processado';
  END IF;

  -- Reject withdrawal
  UPDATE affiliate_withdrawals
  SET status = 'rejected',
      rejection_reason = p_reason,
      processed_at = now(),
      processed_by = p_admin_id
  WHERE id = p_withdrawal_id;

  -- Credit balance back
  UPDATE affiliate_profiles
  SET balance = balance + v_amount
  WHERE id = v_affiliate_id;
END;
$$;
