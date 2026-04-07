-- Extend get_pix_order_by_token to return fields needed for MP API fallback polling
-- (id, seller_id, mp_payment_id) so get-pix-status can check payment status directly
-- with Mercado Pago when the webhook fails or is delayed.

DROP FUNCTION IF EXISTS get_pix_order_by_token(uuid, uuid);

CREATE OR REPLACE FUNCTION get_pix_order_by_token(p_order_id uuid, p_token uuid)
RETURNS TABLE (
  id uuid,
  seller_id uuid,
  mp_payment_id text,
  order_number text,
  total_amount numeric,
  pix_qr_code text,
  pix_qr_code_base64 text,
  pix_ticket_url text,
  pix_expires_at timestamptz,
  payment_status text,
  pix_regeneration_count integer
)
LANGUAGE sql
SECURITY DEFINER
STABLE
AS $$
  SELECT
    o.id,
    o.seller_id,
    o.mp_payment_id,
    o.order_number,
    o.total_amount,
    o.pix_qr_code,
    o.pix_qr_code_base64,
    o.pix_ticket_url,
    o.pix_expires_at,
    o.payment_status,
    o.pix_regeneration_count
  FROM orders o
  WHERE o.id = p_order_id
    AND o.pix_access_token = p_token;
$$;
