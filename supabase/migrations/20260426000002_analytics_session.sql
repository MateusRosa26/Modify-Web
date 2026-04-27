-- analytics_session: one row per session. Updated incrementally as events arrive.
-- ip_hash is HMAC-SHA256(ip_truncated, daily_salt). ip_truncated is the IP with
-- the 4th octet zeroed (e.g. 189.45.12.0). The full IP is never persisted.

create table if not exists public.analytics_session (
  session_id uuid primary key,
  visitor_id uuid not null references public.visitor_profile(visitor_id) on delete cascade,
  user_id    uuid references auth.users(id) on delete set null,

  started_at timestamptz not null default now(),
  ended_at   timestamptz,
  duration_seconds int,

  ip_hash       text,
  ip_truncated  text,
  country text,
  region  text,
  city    text,
  device_type text,
  browser     text,
  os          text,

  landing_page text,
  exit_page    text,
  pages_viewed int default 1,
  events_count int default 0,
  is_bounce    boolean,

  utm_source   text,
  utm_medium   text,
  utm_campaign text,
  utm_term     text,
  utm_content  text,
  gclid        text,
  fbclid       text,
  referrer     text,

  is_bot     boolean not null default false,
  bot_reason text,

  created_at timestamptz not null default now()
);

create index if not exists idx_session_visitor
  on public.analytics_session(visitor_id);

create index if not exists idx_session_started
  on public.analytics_session(started_at desc);

create index if not exists idx_session_bot
  on public.analytics_session(is_bot) where is_bot = false;

create index if not exists idx_session_utm
  on public.analytics_session(utm_source, utm_campaign) where is_bot = false;

alter table public.analytics_session enable row level security;

create policy "analytics_session_select_admin"
  on public.analytics_session for select
  using (public.is_admin());
