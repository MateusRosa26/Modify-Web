-- Covering index for the FK `analytics_session.user_id -> auth.users(id)`.
-- Caught by Supabase performance advisor (`unindexed_foreign_keys`).
-- Used by VisitorsExplorer / SessionsExplorer queries that filter by user_id
-- and by the cascade-on-delete check when an auth user is removed.

create index if not exists idx_session_user
  on public.analytics_session(user_id) where user_id is not null;
