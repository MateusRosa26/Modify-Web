-- Shopping carts: 1 per user, server-side persistence
CREATE TABLE shopping_carts (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id         UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  recovery_token  UUID UNIQUE DEFAULT gen_random_uuid(),
  updated_at      TIMESTAMPTZ DEFAULT now(),
  created_at      TIMESTAMPTZ DEFAULT now(),
  UNIQUE(user_id)
);

CREATE INDEX idx_shopping_carts_updated_at ON shopping_carts(updated_at);

-- Cart items: denormalized product data for email snapshots
CREATE TABLE shopping_cart_items (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  cart_id         UUID NOT NULL REFERENCES shopping_carts(id) ON DELETE CASCADE,
  product_id      UUID NOT NULL,
  product_name    TEXT NOT NULL,
  product_image   TEXT,
  price           NUMERIC(10,2) NOT NULL,
  color_name      TEXT,
  color_hex       TEXT,
  size            TEXT,
  quantity        INTEGER NOT NULL DEFAULT 1,
  seller_id       UUID NOT NULL,
  seller_name     TEXT NOT NULL,
  created_at      TIMESTAMPTZ DEFAULT now()
);

CREATE INDEX idx_shopping_cart_items_cart_id ON shopping_cart_items(cart_id);

-- Abandoned cart email tracking: 1 email per abandonment cycle
CREATE TABLE abandoned_cart_emails (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  cart_id         UUID NOT NULL REFERENCES shopping_carts(id) ON DELETE CASCADE,
  user_id         UUID NOT NULL,
  sent_at         TIMESTAMPTZ DEFAULT now(),
  cart_updated_at TIMESTAMPTZ NOT NULL,
  coupon_code     TEXT
);

CREATE UNIQUE INDEX idx_abandoned_cart_email_cycle
  ON abandoned_cart_emails(cart_id, cart_updated_at);

-- Trigger: update shopping_carts.updated_at when items change
CREATE OR REPLACE FUNCTION update_shopping_cart_updated_at()
RETURNS TRIGGER AS $$
DECLARE
  target_cart_id UUID;
BEGIN
  IF TG_OP = 'DELETE' THEN
    target_cart_id := OLD.cart_id;
  ELSE
    target_cart_id := NEW.cart_id;
  END IF;

  UPDATE shopping_carts SET updated_at = now() WHERE id = target_cart_id;

  IF TG_OP = 'DELETE' THEN
    RETURN OLD;
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trg_cart_item_update_cart_ts
  AFTER INSERT OR UPDATE OR DELETE ON shopping_cart_items
  FOR EACH ROW EXECUTE FUNCTION update_shopping_cart_updated_at();

-- RLS: users can only access their own cart
ALTER TABLE shopping_carts ENABLE ROW LEVEL SECURITY;
ALTER TABLE shopping_cart_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE abandoned_cart_emails ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can manage own cart"
  ON shopping_carts FOR ALL
  USING (user_id = auth.uid())
  WITH CHECK (user_id = auth.uid());

CREATE POLICY "Users can manage own cart items"
  ON shopping_cart_items FOR ALL
  USING (cart_id IN (SELECT id FROM shopping_carts WHERE user_id = auth.uid()))
  WITH CHECK (cart_id IN (SELECT id FROM shopping_carts WHERE user_id = auth.uid()));

CREATE POLICY "Service role only for abandoned cart emails"
  ON abandoned_cart_emails FOR ALL
  USING (false);

-- RPC: recovery token lookup (SECURITY DEFINER for pre-auth access)
CREATE OR REPLACE FUNCTION get_cart_by_recovery_token(p_token UUID)
RETURNS TABLE (
  cart_id         UUID,
  user_id         UUID,
  product_id      UUID,
  product_name    TEXT,
  product_image   TEXT,
  price           NUMERIC(10,2),
  color_name      TEXT,
  color_hex       TEXT,
  size            TEXT,
  quantity        INTEGER,
  seller_id       UUID,
  seller_name     TEXT
) AS $$
BEGIN
  RETURN QUERY
  SELECT
    sc.id AS cart_id,
    sc.user_id,
    sci.product_id,
    sci.product_name,
    sci.product_image,
    sci.price,
    sci.color_name,
    sci.color_hex,
    sci.size,
    sci.quantity,
    sci.seller_id,
    sci.seller_name
  FROM shopping_carts sc
  JOIN shopping_cart_items sci ON sci.cart_id = sc.id
  WHERE sc.recovery_token = p_token;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- RPC: find abandoned carts (>24h, has items, no email this cycle, no recent order, marketing opt-in)
-- Uses public.users table (not auth.users) — columns: email, first_name, last_name, username, marketing_emails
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
  WHERE sc.updated_at < now() - interval '24 hours'
    AND EXISTS (SELECT 1 FROM shopping_cart_items sci WHERE sci.cart_id = sc.id)
    AND NOT EXISTS (
      SELECT 1 FROM abandoned_cart_emails ace
      WHERE ace.cart_id = sc.id AND ace.cart_updated_at = sc.updated_at
    )
    AND NOT EXISTS (
      SELECT 1 FROM orders o
      WHERE o.user_id = sc.user_id AND o.created_at > sc.updated_at
    )
    AND COALESCE(u.marketing_emails, true) = true;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- RPC: cleanup old empty carts (>30 days, no items)
CREATE OR REPLACE FUNCTION cleanup_old_carts()
RETURNS void AS $$
BEGIN
  DELETE FROM shopping_carts
  WHERE updated_at < now() - interval '30 days'
    AND NOT EXISTS (SELECT 1 FROM shopping_cart_items WHERE cart_id = shopping_carts.id);
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;
