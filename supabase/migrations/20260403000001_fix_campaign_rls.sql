-- Migration: fix campaign RLS vulnerabilities
-- 1. Replace buyer update policy — only allow sent→used transition
-- 2. Add trigger to prevent column tampering on coupon_codes
-- 3. Restrict coupon_codes delete to pending campaigns only

-- ─── 1. Drop overly-permissive buyer update policy ──────────────────
DROP POLICY IF EXISTS "buyer_update_own_coupon_code" ON coupon_codes;

-- Recreate: buyer can only update their own code that is currently 'sent',
-- and the new status must be 'used'
CREATE POLICY "buyer_update_own_coupon_code" ON coupon_codes
  FOR UPDATE TO authenticated
  USING (
    customer_id = auth.uid()
    AND status = 'sent'
  )
  WITH CHECK (
    customer_id = auth.uid()
    AND status = 'used'
  );

-- ─── 2. Trigger to enforce valid column changes ─────────────────────
-- Prevents buyer from changing campaign_id, code, customer_id, or email_sent_at
CREATE OR REPLACE FUNCTION validate_coupon_code_update()
RETURNS TRIGGER AS $$
BEGIN
  IF NEW.campaign_id != OLD.campaign_id THEN
    RAISE EXCEPTION 'Cannot change campaign_id';
  END IF;
  IF NEW.code != OLD.code THEN
    RAISE EXCEPTION 'Cannot change code';
  END IF;
  IF NEW.customer_id != OLD.customer_id THEN
    RAISE EXCEPTION 'Cannot change customer_id';
  END IF;
  IF NEW.email_sent_at IS DISTINCT FROM OLD.email_sent_at AND OLD.email_sent_at IS NOT NULL THEN
    RAISE EXCEPTION 'Cannot change email_sent_at';
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trg_validate_coupon_code_update ON coupon_codes;
CREATE TRIGGER trg_validate_coupon_code_update
  BEFORE UPDATE ON coupon_codes
  FOR EACH ROW
  EXECUTE FUNCTION validate_coupon_code_update();

-- ─── 3. Fix coupon_codes delete — restrict to pending campaigns ─────
DROP POLICY IF EXISTS "seller_delete_own_coupon_codes" ON coupon_codes;

CREATE POLICY "seller_delete_own_coupon_codes" ON coupon_codes
  FOR DELETE TO authenticated
  USING (
    campaign_id IN (
      SELECT id FROM coupon_campaigns
      WHERE seller_id = (SELECT id FROM seller_profiles WHERE user_id = auth.uid())
        AND dispatch_status = 'pending'
    )
  );
