-- supabase/migrations/20260427100003_mv_analytics_realtime_24h.sql
-- Hourly buckets for the last 24 hours. Refreshed every 5 minutes.
-- Rollback:
--   drop function public.refresh_analytics_realtime_24h();
--   drop materialized view public.mv_analytics_realtime_24h;

create materialized view if not exists public.mv_analytics_realtime_24h as
with sessions as (
  select
    date_trunc('hour', started_at) as hour_bucket,
    visitor_id,
    is_bot,
    utm_source,
    utm_medium,
    country,
    device_type,
    landing_page
  from public.analytics_session
  where started_at >= now() - interval '24 hours'
),
events as (
  select
    date_trunc('hour', created_at) as hour_bucket,
    event_type,
    is_bot,
    page_path
  from public.analytics_events
  where created_at >= now() - interval '24 hours'
)
select
  hb as hour_bucket,
  coalesce(s_metrics.sessions_total, 0)        as sessions_total,
  coalesce(s_metrics.sessions_human, 0)        as sessions_human,
  coalesce(s_metrics.unique_visitors, 0)       as unique_visitors,
  coalesce(e_metrics.page_views, 0)            as page_views,
  coalesce(e_metrics.events_total, 0)          as events_total
from generate_series(
  date_trunc('hour', now() - interval '23 hours'),
  date_trunc('hour', now()),
  interval '1 hour'
) hb
left join (
  select
    hour_bucket,
    count(*)                                   as sessions_total,
    count(*) filter (where not is_bot)         as sessions_human,
    count(distinct visitor_id) filter (where not is_bot) as unique_visitors
  from sessions
  group by hour_bucket
) s_metrics on s_metrics.hour_bucket = hb
left join (
  select
    hour_bucket,
    count(*) filter (where event_type = 'page_view' and not is_bot) as page_views,
    count(*) filter (where not is_bot)                              as events_total
  from events
  group by hour_bucket
) e_metrics on e_metrics.hour_bucket = hb
order by hb;

create unique index if not exists idx_mv_realtime_24h_bucket
  on public.mv_analytics_realtime_24h(hour_bucket);

-- Self-healing populate guard: if the MV exists but is unpopulated (e.g. after a
-- non-concurrent drop+recreate), do a one-off non-concurrent refresh so the
-- cron's first CONCURRENTLY call doesn't hit 42P22.
do $$
begin
  if not exists (
    select 1 from pg_matviews
    where schemaname = 'public'
      and matviewname = 'mv_analytics_realtime_24h'
      and ispopulated
  ) then
    refresh materialized view public.mv_analytics_realtime_24h;
  end if;
end $$;

-- RLS does not apply to materialized views directly; gate access via a security-definer wrapper.
revoke all on public.mv_analytics_realtime_24h from public, anon, authenticated;

create or replace function public.get_realtime_24h()
returns setof public.mv_analytics_realtime_24h
language plpgsql
stable
security definer
set search_path = public, pg_catalog
as $$
begin
  if not public.is_admin() then
    raise exception 'Forbidden' using errcode = '42501';
  end if;
  return query select * from public.mv_analytics_realtime_24h order by hour_bucket;
end;
$$;

revoke execute on function public.get_realtime_24h() from public, anon, authenticated;
grant  execute on function public.get_realtime_24h() to authenticated;

create or replace function public.refresh_analytics_realtime_24h()
returns void
language plpgsql
security definer
set search_path = public, pg_catalog
as $$
declare
  v_t0 timestamptz := clock_timestamp();
begin
  refresh materialized view concurrently public.mv_analytics_realtime_24h;

  insert into public.analytics_job_log (job_name, rows_processed, status, duration_ms)
  values (
    'refresh_analytics_realtime_24h',
    0,
    'success',
    extract(milliseconds from clock_timestamp() - v_t0)::int
  );
exception when others then
  insert into public.analytics_job_log (job_name, status, error_msg, duration_ms)
  values (
    'refresh_analytics_realtime_24h',
    'error',
    sqlerrm,
    extract(milliseconds from clock_timestamp() - v_t0)::int
  );
  raise;
end;
$$;

revoke execute on function public.refresh_analytics_realtime_24h() from public, anon, authenticated;
grant  execute on function public.refresh_analytics_realtime_24h() to service_role;
