-- supabase/migrations/20260427100001_analytics_marketplace_daily.sql
-- Site-wide daily rollup. One row per date.
-- Sources: analytics_session (one row per session, with is_bot flag).
-- Rollback: drop table public.analytics_marketplace_daily;

create table if not exists public.analytics_marketplace_daily (
  date date primary key,

  sessions_total            int     not null default 0,
  sessions_human            int     not null default 0,
  sessions_bot              int     not null default 0,
  unique_visitors_daily     int     not null default 0,
  unique_visitors_returning int     not null default 0,

  page_views_total          int     not null default 0,
  page_views_human          int     not null default 0,
  events_total              int     not null default 0,
  events_bot                int     not null default 0,

  avg_session_duration_seconds int     not null default 0,
  bounce_rate                  numeric(5,2) not null default 0,
  pages_per_session            numeric(6,2) not null default 0,

  top_landing_pages jsonb not null default '[]'::jsonb,
  top_exit_pages    jsonb not null default '[]'::jsonb,
  traffic_sources   jsonb not null default '[]'::jsonb,
  country_breakdown jsonb not null default '{}'::jsonb,
  device_breakdown  jsonb not null default '{}'::jsonb,

  computed_at timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);

create index if not exists idx_amd_date_desc
  on public.analytics_marketplace_daily(date desc);

alter table public.analytics_marketplace_daily enable row level security;

create policy "amd_select_admin"
  on public.analytics_marketplace_daily
  for select
  using (public.is_admin());

-- service_role bypasses RLS by default; no explicit insert/update policy needed.

comment on table public.analytics_marketplace_daily is
  'Site-wide daily rollup populated by aggregate_marketplace_daily(). Distinct from per-seller analytics_daily_metrics.';
