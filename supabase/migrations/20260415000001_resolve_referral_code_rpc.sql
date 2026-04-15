-- =====================================================
-- Add resolve_referral_code RPC for post-signup binding
--
-- Problem: client-side bind (use-referral-binding.ts) tries to SELECT
-- users.referral_code cross-user, but RLS only allows reading own row.
-- Result: lookup always returns null for regular clients' codes,
-- and the bind fails with "Código inválido" even when the code exists.
--
-- Solution: SECURITY DEFINER RPC that looks up the referrer in both
-- users.referral_code and affiliate_profiles.referral_code (approved only),
-- bypassing RLS. Returns the referrer user_id or NULL.
-- =====================================================

CREATE OR REPLACE FUNCTION public.resolve_referral_code(_code TEXT)
RETURNS UUID
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT id FROM public.users
  WHERE referral_code = upper(trim(_code))
  UNION ALL
  SELECT user_id FROM public.affiliate_profiles
  WHERE referral_code = upper(trim(_code))
    AND status = 'approved'
  LIMIT 1;
$$;

REVOKE ALL ON FUNCTION public.resolve_referral_code(TEXT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.resolve_referral_code(TEXT) TO authenticated;
GRANT EXECUTE ON FUNCTION public.resolve_referral_code(TEXT) TO service_role;
