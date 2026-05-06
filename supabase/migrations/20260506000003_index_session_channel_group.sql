-- Phase 3 / Task 3.4: indexes to speed up channel_group filters and time-windowed
-- breakdowns by channel.

CREATE INDEX IF NOT EXISTS idx_session_channel_group
  ON public.analytics_session(channel_group);

CREATE INDEX IF NOT EXISTS idx_session_started_channel
  ON public.analytics_session(started_at DESC, channel_group);
