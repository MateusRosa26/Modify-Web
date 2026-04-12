-- =====================================================
-- Atomic RPCs for balance operations.
-- Replaces read-then-write pattern in edge functions
-- to prevent race conditions on concurrent operations.
-- =====================================================

-- 1. Add commission and update affiliate stats (used by referral-commission)
CREATE OR REPLACE FUNCTION add_affiliate_commission_stats(
  p_affiliate_id UUID,
  p_order_amount NUMERIC,
  p_commission_amount NUMERIC
)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
BEGIN
  UPDATE affiliate_profiles
  SET total_sales_count = total_sales_count + 1,
      total_sales_amount = total_sales_amount + p_order_amount,
      pending_balance = pending_balance + p_commission_amount
  WHERE id = p_affiliate_id;
END;
$$;

-- 2. Release commission: move from pending to available (used by referral-cron)
CREATE OR REPLACE FUNCTION release_affiliate_commission(
  p_affiliate_id UUID,
  p_amount NUMERIC
)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
BEGIN
  UPDATE affiliate_profiles
  SET balance = balance + p_amount,
      pending_balance = GREATEST(0, pending_balance - p_amount)
  WHERE id = p_affiliate_id;
END;
$$;

-- 3. Cancel commission: debit pending balance (used by referral-cron)
CREATE OR REPLACE FUNCTION cancel_affiliate_commission(
  p_affiliate_id UUID,
  p_amount NUMERIC
)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
BEGIN
  UPDATE affiliate_profiles
  SET pending_balance = GREATEST(0, pending_balance - p_amount)
  WHERE id = p_affiliate_id;
END;
$$;
