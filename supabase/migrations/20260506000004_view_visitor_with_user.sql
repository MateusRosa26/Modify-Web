-- Phase 3 / Task 3.5: enrichment view exposing user identity (email, name,
-- role, avatar) joined onto visitor_profile. Used by the admin analytics
-- dashboard so logged-in visitors are no longer shown as bare UUIDs.
--
-- The schema reality (vs. the spec):
--   - User table is `public.users` (not `profiles`).
--   - Display name comes from `first_name` + `last_name` (concatenated).
--   - Role lives in `users.user_type` (enum CLIENT/SELLER/DESIGNER/ADMIN);
--     we lowercase it so the UI matches plain strings.
--   - Avatar lives in `seller_profiles.profile_image_webp` for sellers; null
--     for everyone else.
--
-- Security model: this view is `security_invoker = true` so it inherits the
-- caller's RLS, matching how the dashboard already reads visitor_profile.

CREATE OR REPLACE VIEW public.v_visitor_with_user
  WITH (security_invoker = true) AS
SELECT
  vp.*,
  u.email AS user_email,
  NULLIF(TRIM(CONCAT_WS(' ', u.first_name, u.last_name)), '') AS user_name,
  LOWER(u.user_type::text) AS user_role,
  COALESCE(sp.profile_image_webp, sp.profile_image) AS user_avatar
FROM public.visitor_profile vp
LEFT JOIN public.users u ON u.id = vp.user_id
LEFT JOIN public.seller_profiles sp ON sp.user_id = vp.user_id;

GRANT SELECT ON public.v_visitor_with_user TO authenticated;
