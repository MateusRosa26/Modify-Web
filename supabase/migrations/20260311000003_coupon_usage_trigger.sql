-- Fix bug: current_uses was never incremented when a coupon was used.
-- Trigger increments atomically after each coupon_usage row is inserted.

CREATE OR REPLACE FUNCTION increment_coupon_uses()
RETURNS TRIGGER AS $$
BEGIN
  UPDATE coupons
  SET current_uses = current_uses + 1
  WHERE id = NEW.coupon_id;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

DROP TRIGGER IF EXISTS trg_coupon_usage_increment ON coupon_usage;

CREATE TRIGGER trg_coupon_usage_increment
AFTER INSERT ON coupon_usage
FOR EACH ROW EXECUTE FUNCTION increment_coupon_uses();
