ALTER TABLE seller_profiles
  ADD COLUMN abandoned_cart_coupon_enabled BOOLEAN DEFAULT false,
  ADD COLUMN abandoned_cart_coupon_id UUID REFERENCES coupons(id) ON DELETE SET NULL;
