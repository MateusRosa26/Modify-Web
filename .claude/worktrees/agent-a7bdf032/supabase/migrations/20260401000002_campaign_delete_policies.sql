-- Migration: add DELETE policies for coupon_campaigns and coupon_codes
-- Allows sellers to delete their own pending campaigns and associated codes

-- coupon_campaigns: vendedor deleta as próprias campanhas pendentes
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies WHERE tablename = 'coupon_campaigns' AND policyname = 'seller_delete_own_campaigns'
  ) THEN
    EXECUTE $policy$
      CREATE POLICY "seller_delete_own_campaigns" ON coupon_campaigns
        FOR DELETE TO authenticated
        USING (
          seller_id = (SELECT id FROM seller_profiles WHERE user_id = auth.uid())
          AND dispatch_status = 'pending'
        );
    $policy$;
  END IF;
END $$;

-- coupon_codes: vendedor deleta códigos das próprias campanhas
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies WHERE tablename = 'coupon_codes' AND policyname = 'seller_delete_own_coupon_codes'
  ) THEN
    EXECUTE $policy$
      CREATE POLICY "seller_delete_own_coupon_codes" ON coupon_codes
        FOR DELETE TO authenticated
        USING (
          campaign_id IN (
            SELECT id FROM coupon_campaigns
            WHERE seller_id = (SELECT id FROM seller_profiles WHERE user_id = auth.uid())
          )
        );
    $policy$;
  END IF;
END $$;
