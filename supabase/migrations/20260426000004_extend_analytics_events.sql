-- Add typed columns to analytics_events so we don't lean on event_data JSONB
-- for everything. event_data is kept forever for retro-compat with legacy events.
-- session_id / visitor_id are nullable because old rows have neither.

alter table public.analytics_events
  add column if not exists session_id  uuid references public.analytics_session(session_id) on delete cascade,
  add column if not exists visitor_id  uuid references public.visitor_profile(visitor_id)  on delete cascade,
  add column if not exists page_url    text,
  add column if not exists page_path   text,
  add column if not exists page_title  text,
  add column if not exists referrer    text,
  add column if not exists duration_ms int,
  add column if not exists scroll_depth int,
  add column if not exists cta_id      text,
  add column if not exists is_bot      boolean not null default false;

create index if not exists idx_events_session
  on public.analytics_events(session_id) where session_id is not null;

create index if not exists idx_events_visitor
  on public.analytics_events(visitor_id) where visitor_id is not null;

create index if not exists idx_events_path
  on public.analytics_events(page_path) where is_bot = false and page_path is not null;

create index if not exists idx_events_type_created
  on public.analytics_events(event_type, created_at desc) where is_bot = false;
