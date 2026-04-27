-- visitor_profile: one row per persistent visitor (UUID stored in localStorage).
-- first_* columns are written exactly once (acquisition snapshot).
-- last_*  columns are updated on every new session that arrives with a non-null UTM/referrer.
-- Inserts/updates are restricted to service role (used by the ingest-analytics edge function).
-- Selects are restricted to admins via is_admin().

create table if not exists public.visitor_profile (
  visitor_id uuid primary key,
  first_seen_at timestamptz not null default now(),
  last_seen_at  timestamptz not null default now(),
  total_sessions int not null default 1,
  total_events   int not null default 0,

  -- first-touch attribution (write-once)
  first_utm_source   text,
  first_utm_medium   text,
  first_utm_campaign text,
  first_utm_term     text,
  first_utm_content  text,
  first_referrer     text,
  first_landing_page text,
  first_gclid        text,
  first_fbclid       text,

  -- last-touch attribution (per-session refresh)
  last_utm_source    text,
  last_utm_medium    text,
  last_utm_campaign  text,
  last_utm_term      text,
  last_utm_content   text,
  last_referrer      text,
  last_landing_page  text,
  last_gclid         text,
  last_fbclid        text,

  -- latest tech context
  last_device_type text,
  last_browser     text,
  last_os          text,
  last_country     text,
  last_region      text,
  last_city        text,

  user_id uuid references auth.users(id) on delete set null,
  is_bot  boolean not null default false,

  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_visitor_user
  on public.visitor_profile(user_id) where user_id is not null;

create index if not exists idx_visitor_last_seen
  on public.visitor_profile(last_seen_at desc);

create index if not exists idx_visitor_bot
  on public.visitor_profile(is_bot) where is_bot = false;

alter table public.visitor_profile enable row level security;

create policy "visitor_profile_select_admin"
  on public.visitor_profile for select
  using (public.is_admin());

-- No insert/update/delete policy = blocked for everyone except service_role (which bypasses RLS).
