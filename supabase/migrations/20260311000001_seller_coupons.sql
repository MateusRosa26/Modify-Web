-- Migration: seller_coupons
-- Adds seller_id FK to coupons table so sellers can own their coupons.
-- seller_id = NULL → platform coupon (backwards-compatible, no existing rows break)
-- seller_id = <uuid> → seller coupon, seller absorbs 100% of discount

ALTER TABLE coupons
  ADD COLUMN IF NOT EXISTS seller_id uuid REFERENCES seller_profiles(id) ON DELETE CASCADE;

CREATE INDEX IF NOT EXISTS idx_coupons_seller_id ON coupons(seller_id);
