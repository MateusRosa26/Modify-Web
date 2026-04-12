-- =====================================================
-- RPC: request_affiliate_withdrawal
-- Atomically creates withdrawal and debits balance.
-- Runs as SECURITY DEFINER to bypass the
-- protect_affiliate_profile_columns trigger.
-- =====================================================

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
  -- Get affiliate profile for current user
  SELECT id, balance INTO v_affiliate_id, v_balance
  FROM affiliate_profiles
  WHERE user_id = auth.uid()
    AND status = 'approved';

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
