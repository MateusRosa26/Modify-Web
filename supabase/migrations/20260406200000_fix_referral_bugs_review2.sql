-- =====================================================
-- Fix referral system bugs found in code review #2
-- =====================================================

-- BUG 9: RLS blocks cross-user affiliate_profiles reads
-- The checkout validation hook needs to read approved affiliate profiles
-- to verify the referral code and determine discount.
-- Add a public SELECT policy for approved affiliates (authenticated users only).
CREATE POLICY affiliate_profiles_select_approved
  ON affiliate_profiles
  FOR SELECT
  TO authenticated
  USING (status = 'approved');

-- BUG 10: Affiliates can't join orders they don't own to see order_number.
-- Add a SELECT policy that allows affiliates to read orders linked to their commissions.
CREATE POLICY orders_select_affiliate_commission
  ON orders
  FOR SELECT
  TO authenticated
  USING (
    id IN (
      SELECT ac.order_id FROM affiliate_commissions ac
      JOIN affiliate_profiles ap ON ac.affiliate_id = ap.id
      WHERE ap.user_id = auth.uid()
    )
  );

-- BUG 1: admin_process_withdrawal_rejection missing GRANT EXECUTE
GRANT EXECUTE ON FUNCTION admin_process_withdrawal_rejection(UUID, TEXT, UUID) TO authenticated;
GRANT EXECUTE ON FUNCTION admin_process_withdrawal_rejection(UUID, TEXT, UUID) TO service_role;

-- BUG 2: Withdrawal RPC race condition — add FOR UPDATE lock
-- Also BUG 3: Add CHECK constraints on balance columns
-- Also BUG 8: Use auth.uid() instead of trusting client-supplied admin_id
CREATE OR REPLACE FUNCTION request_affiliate_withdrawal(
  p_amount NUMERIC,
  p_pix_key TEXT
)
RETURNS UUID
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  v_affiliate_id UUID;
  v_balance NUMERIC;
  v_withdrawal_id UUID;
BEGIN
  -- FOR UPDATE prevents concurrent withdrawals from reading same balance
  SELECT id, balance INTO v_affiliate_id, v_balance
  FROM affiliate_profiles
  WHERE user_id = auth.uid()
    AND status = 'approved'
  FOR UPDATE;

  IF v_affiliate_id IS NULL THEN
    RAISE EXCEPTION 'Perfil de afiliado nao encontrado ou nao aprovado';
  END IF;

  IF p_amount < 50 THEN
    RAISE EXCEPTION 'Valor minimo para saque: R$ 50,00';
  END IF;

  IF v_balance < p_amount THEN
    RAISE EXCEPTION 'Saldo insuficiente';
  END IF;

  IF p_pix_key IS NULL OR p_pix_key = '' THEN
    RAISE EXCEPTION 'Chave PIX nao informada';
  END IF;

  -- Create withdrawal
  INSERT INTO affiliate_withdrawals (affiliate_id, amount, pix_key, status)
  VALUES (v_affiliate_id, p_amount, p_pix_key, 'requested')
  RETURNING id INTO v_withdrawal_id;

  -- Debit balance
  UPDATE affiliate_profiles
  SET balance = balance - p_amount
  WHERE id = v_affiliate_id;

  RETURN v_withdrawal_id;
END;
$$;

GRANT EXECUTE ON FUNCTION request_affiliate_withdrawal(NUMERIC, TEXT) TO authenticated;
GRANT EXECUTE ON FUNCTION request_affiliate_withdrawal(NUMERIC, TEXT) TO service_role;

-- BUG 8: Fix admin_process_withdrawal_rejection to use auth.uid() instead of trusting p_admin_id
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
  -- Use auth.uid() instead of trusting client-supplied p_admin_id
  SELECT EXISTS(SELECT 1 FROM users WHERE id = auth.uid() AND user_type = 'ADMIN') INTO v_is_admin;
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

GRANT EXECUTE ON FUNCTION admin_process_withdrawal_rejection(UUID, TEXT, UUID) TO authenticated;
GRANT EXECUTE ON FUNCTION admin_process_withdrawal_rejection(UUID, TEXT, UUID) TO service_role;

-- BUG 3: CHECK constraints on balance columns
ALTER TABLE affiliate_profiles
  ADD CONSTRAINT check_balance_non_negative CHECK (balance >= 0),
  ADD CONSTRAINT check_pending_balance_non_negative CHECK (pending_balance >= 0);
