-- Bug fix for migration 20260426000004_extend_analytics_events.sql.
--
-- That migration tried to add `session_id uuid references public.analytics_session(session_id)`
-- via `add column if not exists`. The `session_id` column already existed in
-- `analytics_events` from a much earlier migration, so the IF NOT EXISTS skipped
-- the entire ADD COLUMN clause — including the FOREIGN KEY constraint, which
-- was therefore never created.
--
-- We add the FK explicitly here, with NOT VALID so the ~4589 legacy events
-- (created by the pre-Phase-1 client which generated session_ids client-side
-- but never created corresponding `analytics_session` rows) are not rejected.
-- New inserts after this migration WILL be validated.
--
-- The legacy orphan events remain queryable via `analytics_events` directly;
-- they will simply not appear in the new admin dashboards that JOIN against
-- `analytics_session` (which is the desired behavior — those rows pre-date the
-- new collection pipeline and have no session/visitor metadata anyway).

alter table public.analytics_events
  add constraint analytics_events_session_id_fkey
  foreign key (session_id) references public.analytics_session(session_id) on delete cascade
  not valid;
