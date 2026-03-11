-- RLS policies for seller-owned coupons and anon store vitrine access

-- Usuários autenticados podem ler cupons ativos (checkout + vitrine autenticada)
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies WHERE tablename = 'coupons' AND policyname = 'authenticated_read_active_coupons'
  ) THEN
    EXECUTE $policy$
      CREATE POLICY "authenticated_read_active_coupons" ON coupons
        FOR SELECT TO authenticated
        USING (is_active = true);
    $policy$;
  END IF;
END $$;

-- Visitantes anônimos podem ver cupons públicos ativos (vitrine pública da loja)
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies WHERE tablename = 'coupons' AND policyname = 'anon_read_public_coupons'
  ) THEN
    EXECUTE $policy$
      CREATE POLICY "anon_read_public_coupons" ON coupons
        FOR SELECT TO anon
        USING (is_active = true AND is_public = true);
    $policy$;
  END IF;
END $$;

-- Vendedor cria cupons apenas para si, forçando subsidy_type = 'seller'
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies WHERE tablename = 'coupons' AND policyname = 'seller_create_own_coupons'
  ) THEN
    EXECUTE $policy$
      CREATE POLICY "seller_create_own_coupons" ON coupons
        FOR INSERT WITH CHECK (
          seller_id = (SELECT id FROM seller_profiles WHERE user_id = auth.uid())
          AND subsidy_type = 'seller'
          AND (platform_share_percent IS NULL OR platform_share_percent = 0)
        );
    $policy$;
  END IF;
END $$;

-- Vendedor edita apenas seus cupons
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies WHERE tablename = 'coupons' AND policyname = 'seller_update_own_coupons'
  ) THEN
    EXECUTE $policy$
      CREATE POLICY "seller_update_own_coupons" ON coupons
        FOR UPDATE USING (
          seller_id = (SELECT id FROM seller_profiles WHERE user_id = auth.uid())
        );
    $policy$;
  END IF;
END $$;

-- Vendedor apaga apenas seus cupons
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies WHERE tablename = 'coupons' AND policyname = 'seller_delete_own_coupons'
  ) THEN
    EXECUTE $policy$
      CREATE POLICY "seller_delete_own_coupons" ON coupons
        FOR DELETE USING (
          seller_id = (SELECT id FROM seller_profiles WHERE user_id = auth.uid())
        );
    $policy$;
  END IF;
END $$;
