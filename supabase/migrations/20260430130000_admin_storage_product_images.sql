-- =====================================================
-- Admin Product Editor — storage RLS para bucket product-images
-- =====================================================
-- Descoberto durante smoke test: a policy "Sellers can manage own product images"
-- exige existência de seller_profiles para o user logado. Admin não tem
-- seller_profiles, então uploads de imagens falhavam com 403 RLS no save.
-- Esta migration adiciona policy ALL para admin no bucket product-images.

CREATE POLICY "Admin can manage all product-images storage"
  ON storage.objects FOR ALL
  USING (
    bucket_id = 'product-images'
    AND EXISTS (
      SELECT 1 FROM public.users
      WHERE id = auth.uid() AND user_type = 'ADMIN'
    )
  )
  WITH CHECK (
    bucket_id = 'product-images'
    AND EXISTS (
      SELECT 1 FROM public.users
      WHERE id = auth.uid() AND user_type = 'ADMIN'
    )
  );
