-- ============================================================
-- Fix: admin não consegue aprovar/rejeitar/desativar vendedores
-- ============================================================
-- A migration 20260519000000_seller_approval_system.sql criou todas as
-- policies de SELECT (admin via is_admin()) e UPDATE em products, mas
-- esqueceu de criar UPDATE em seller_profiles para admin.
--
-- A única policy de UPDATE existente é update_own_seller_profile
-- (user_id = auth.uid()), então o admin recebe 0 rows afetados sem erro
-- (silent RLS) ao chamar:
--   .update({ approval_status: 'approved' }).eq('id', sellerId)
-- causando o bug em AdminSellersPage: aprovação não persiste.
--
-- Atinge também rejectSeller, reopenSeller, toggleActive e updateFee
-- (use-admin-sellers.ts), que também fazem UPDATE direto na tabela.
-- ============================================================

DROP POLICY IF EXISTS admin_update_seller_profiles ON public.seller_profiles;

CREATE POLICY admin_update_seller_profiles ON public.seller_profiles
  FOR UPDATE
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

COMMENT ON POLICY admin_update_seller_profiles ON public.seller_profiles IS
  'Admin pode atualizar qualquer seller_profile (aprovação, rejeição, toggle is_active, fee, etc).';
