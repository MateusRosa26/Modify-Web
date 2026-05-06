-- Phase 3 / Task 3.2: add channel_group columns to analytics tables.
-- Idempotent: uses IF NOT EXISTS, safe to re-apply.

ALTER TABLE public.analytics_session
  ADD COLUMN IF NOT EXISTS channel_group TEXT;

ALTER TABLE public.visitor_profile
  ADD COLUMN IF NOT EXISTS first_channel_group TEXT,
  ADD COLUMN IF NOT EXISTS last_channel_group TEXT;
