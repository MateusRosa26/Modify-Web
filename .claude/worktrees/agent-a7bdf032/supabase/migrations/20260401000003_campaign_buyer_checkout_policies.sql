-- Migration: add buyer checkout policies for campaign coupon usage
-- Allows buyers to mark their own coupon code as used and register usage

-- coupon_codes: comprador marca seu próprio código como usado no checkout
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies WHERE tablename = 'coupon_codes' AND policyname = 'buyer_update_own_coupon_code'
  ) THEN
    EXECUTE $policy$
      CREATE POLICY "buyer_update_own_coupon_code" ON coupon_codes
        FOR UPDATE TO authenticated
        USING (customer_id = auth.uid())
        WITH CHECK (customer_id = auth.uid());
    $policy$;
  END IF;
END $$;

-- campaign_usage: comprador registra uso do código ao finalizar compra
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies WHERE tablename = 'campaign_usage' AND policyname = 'buyer_insert_own_campaign_usage'
  ) THEN
    EXECUTE $policy$
      CREATE POLICY "buyer_insert_own_campaign_usage" ON campaign_usage
        FOR INSERT TO authenticated
        WITH CHECK (user_id = auth.uid());
    $policy$;
  END IF;
END $$;
