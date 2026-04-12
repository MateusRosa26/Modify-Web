-- PIX payment data columns + access token + regeneration counter
ALTER TABLE orders
  ADD COLUMN IF NOT EXISTS pix_qr_code text,
  ADD COLUMN IF NOT EXISTS pix_qr_code_base64 text,
  ADD COLUMN IF NOT EXISTS pix_ticket_url text,
  ADD COLUMN IF NOT EXISTS pix_expires_at timestamptz,
  ADD COLUMN IF NOT EXISTS pix_access_token uuid NOT NULL DEFAULT gen_random_uuid(),
  ADD COLUMN IF NOT EXISTS pix_regeneration_count integer NOT NULL DEFAULT 0;

-- Backfill existing orders that got NULL from the ADD COLUMN
UPDATE orders SET pix_access_token = gen_random_uuid() WHERE pix_access_token IS NULL;
UPDATE orders SET pix_regeneration_count = 0 WHERE pix_regeneration_count IS NULL;

-- Unique index for token lookup
CREATE UNIQUE INDEX IF NOT EXISTS idx_orders_pix_access_token
  ON orders (pix_access_token);

-- RPC for public (unauthenticated) PIX data fetch
CREATE OR REPLACE FUNCTION get_pix_order_by_token(p_order_id uuid, p_token uuid)
RETURNS TABLE (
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
