-- Alterar RPC find_abandoned_carts:
-- 1. Tempo de abandono: 24h -> 6h
-- 2. Cooldown: max 1 email por usuario a cada 7 dias
CREATE OR REPLACE FUNCTION find_abandoned_carts()
RETURNS TABLE (
  cart_id         UUID,
  cart_user_id    UUID,
  cart_recovery_token UUID,
  cart_updated_at TIMESTAMPTZ,
  user_email      TEXT,
  user_name       TEXT
) AS $$
BEGIN
  RETURN QUERY
  SELECT
    sc.id AS cart_id,
    sc.user_id AS cart_user_id,
    sc.recovery_token AS cart_recovery_token,
    sc.updated_at AS cart_updated_at,
    u.email::TEXT AS user_email,
    COALESCE(u.first_name || ' ' || u.last_name, u.first_name, u.username, '')::TEXT AS user_name
  FROM shopping_carts sc
  JOIN users u ON u.id = sc.user_id
  WHERE sc.updated_at < now() - interval '6 hours'
    AND EXISTS (SELECT 1 FROM shopping_cart_items sci WHERE sci.cart_id = sc.id)
    AND NOT EXISTS (
      SELECT 1 FROM abandoned_cart_emails ace
      WHERE ace.cart_id = sc.id AND ace.cart_updated_at = sc.updated_at
    )
    AND NOT EXISTS (
      SELECT 1 FROM abandoned_cart_emails ace
      WHERE ace.user_id = sc.user_id AND ace.sent_at > now() - interval '7 days'
    )
    AND NOT EXISTS (
      SELECT 1 FROM orders o
      WHERE o.user_id = sc.user_id AND o.created_at > sc.updated_at
    )
    AND COALESCE(u.marketing_emails, true) = true;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;
