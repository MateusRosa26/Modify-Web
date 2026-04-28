-- Drops the FK created in 20260426000008_analytics_events_session_fk.sql.
--
-- WHY: The legacy production client (still running today) generates session_ids
-- client-side via crypto.randomUUID() and inserts directly into analytics_events
-- WITHOUT first creating a corresponding `analytics_session` row. The FK rejected
-- those inserts and broke production analytics in real time.
--
-- The FK will be re-added once Phase 1 client refactor (T17–T22) is complete and
-- the legacy direct-insert path is removed. Until then, `session_id` is treated as
-- a soft reference: admin queries that need session metadata will use INNER JOIN
-- and naturally exclude orphan events from the legacy era.
--
-- The visitor_id FK remains in place because the legacy client does not write
-- visitor_id (column was added by us; legacy events have null).

alter table public.analytics_events
  drop constraint if exists analytics_events_session_id_fkey;
