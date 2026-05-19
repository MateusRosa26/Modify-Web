-- ============================================================
-- Hotfix: recursao infinita seller_profiles <-> orders
-- ============================================================
-- A migration 20260519000000_seller_approval_system.sql introduziu
-- em select_public_seller_profiles um EXISTS (SELECT FROM orders ...).
-- A policy orders_select_policy (preexistente) ja fazia o caminho inverso
-- (EXISTS SELECT FROM seller_profiles ...), formando ciclo.
--
-- Resultado em producao: HTTP 500 ("infinite recursion detected in policy
-- for relation seller_profiles" / "orders") em quase todas as queries
-- publicas (products, seller_profiles, orders, users via JOIN).
--
-- Correcao: troca o EXISTS inline por uma funcao SECURITY DEFINER,
-- mesmo padrao de is_admin() ja usado no projeto. SECURITY DEFINER faz
-- a subquery rodar como owner, ignorando RLS de orders, o que quebra
-- o ciclo sem perder a semantica original (buyer ainda enxerga
-- seller_profile de pedidos passados).
-- ============================================================

CREATE OR REPLACE FUNCTION public.user_has_order_with_seller(p_seller_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.orders
     WHERE user_id = auth.uid()
       AND seller_id = p_seller_id
  );
$$;

COMMENT ON FUNCTION public.user_has_order_with_seller(uuid) IS
  'SECURITY DEFINER helper para policies em seller_profiles: evita ciclo com orders_select_policy.';

REVOKE EXECUTE ON FUNCTION public.user_has_order_with_seller(uuid) FROM public;
GRANT  EXECUTE ON FUNCTION public.user_has_order_with_seller(uuid) TO authenticated;

DROP POLICY IF EXISTS select_public_seller_profiles ON public.seller_profiles;
CREATE POLICY select_public_seller_profiles ON public.seller_profiles
  FOR SELECT
  USING (
    (approval_status = 'approved' AND is_active = true)
    OR auth.uid() = user_id
    OR public.user_has_order_with_seller(id)
    OR public.is_admin()
  );
