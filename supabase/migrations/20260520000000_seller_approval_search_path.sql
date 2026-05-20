-- ============================================================
-- Hardening: SET search_path nas 4 trigger functions de approval
-- ============================================================
-- Supabase advisor flagou `function_search_path_mutable` para as
-- functions criadas em 20260519000000_seller_approval_system.sql.
--
-- Risco real era baixo (todas SECURITY INVOKER, refs a tabela ja
-- qualificadas com public.), mas o aviso permanece como dicas de
-- hardening preventivo. Esta migration silencia o advisor e blinda
-- contra mudancas futuras (ex: trocar para SECURITY DEFINER).
-- ============================================================

ALTER FUNCTION public.sync_products_seller_approved()
  SET search_path = public, pg_temp;

ALTER FUNCTION public.enforce_seller_accepting_orders()
  SET search_path = public, pg_temp;

ALTER FUNCTION public.products_inherit_seller_approved()
  SET search_path = public, pg_temp;

ALTER FUNCTION public.validate_approval_transition()
  SET search_path = public, pg_temp;
