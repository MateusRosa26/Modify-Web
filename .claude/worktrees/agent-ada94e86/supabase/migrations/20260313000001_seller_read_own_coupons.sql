-- Permite que o vendedor leia todos os seus próprios cupons (ativos e inativos)
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies WHERE tablename = 'coupons' AND policyname = 'seller_read_own_coupons'
  ) THEN
    EXECUTE $policy$
      CREATE POLICY "seller_read_own_coupons" ON coupons
        FOR SELECT TO authenticated
        USING (
          seller_id = (SELECT id FROM seller_profiles WHERE user_id = auth.uid())
        );
    $policy$;
  END IF;
END $$;
