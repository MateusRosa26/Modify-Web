-- supabase/migrations/20260427100002_aggregate_marketplace_daily.sql
-- Populates analytics_marketplace_daily for [p_start_date, p_end_date].
-- Default: previous 2 days. Idempotent UPSERT.
-- Rollback: drop function public.aggregate_marketplace_daily(date, date);

create or replace function public.aggregate_marketplace_daily(
  p_start_date date default (current_date - 2),
  p_end_date   date default (current_date - 1)
)
returns void
language plpgsql
security definer
set search_path = public, pg_catalog
as $$
declare
  v_start_ts timestamptz := p_start_date::timestamptz;
  v_end_ts   timestamptz := (p_end_date + 1)::timestamptz;
  v_rows     int := 0;
  v_t0       timestamptz := clock_timestamp();
begin
  with sessions_in_range as (
    select s.*,
           s.started_at::date as d
    from public.analytics_session s
    where s.started_at >= v_start_ts and s.started_at < v_end_ts
  ),
  visitor_first_seen as (
    select visitor_id, min(started_at) as first_seen
    from public.analytics_session
    group by visitor_id
  ),
  events_in_range as (
    select e.created_at::date as d,
           e.event_type,
           e.is_bot
    from public.analytics_events e
    where e.created_at >= v_start_ts and e.created_at < v_end_ts
  ),
  daily_basics as (
    select
      s.d as date,
      count(*)                                              as sessions_total,
      count(*) filter (where not s.is_bot)                  as sessions_human,
      count(*) filter (where s.is_bot)                      as sessions_bot,
      count(distinct s.visitor_id) filter (where not s.is_bot)
        as unique_visitors_daily,
      count(distinct s.visitor_id) filter (
        where not s.is_bot and vfs.first_seen < s.d::timestamptz
      )                                                     as unique_visitors_returning,
      coalesce(round(avg(s.duration_seconds)
        filter (where not s.is_bot and s.duration_seconds is not null))::int, 0)
        as avg_session_duration_seconds,
      coalesce(round(
        100.0 * count(*) filter (where not s.is_bot and s.is_bounce)
        / nullif(count(*) filter (where not s.is_bot), 0)
      , 2), 0)::numeric(5,2)                                as bounce_rate,
      coalesce(round(avg(s.pages_viewed)
        filter (where not s.is_bot))::numeric(6,2), 0)      as pages_per_session
    from sessions_in_range s
    left join visitor_first_seen vfs on vfs.visitor_id = s.visitor_id
    group by s.d
  ),
  daily_event_counts as (
    select d,
           count(*) filter (where event_type = 'page_view')                    as page_views_total,
           count(*) filter (where event_type = 'page_view' and not is_bot)     as page_views_human,
           count(*)                                                            as events_total,
           count(*) filter (where is_bot)                                      as events_bot
    from events_in_range
    group by d
  ),
  landing_top as (
    select s.d, jsonb_agg(jsonb_build_object('page', s.landing_page, 'count', cnt)
                          order by cnt desc) as top_json
    from (
      select d, landing_page, count(*) as cnt
      from sessions_in_range
      where not is_bot and landing_page is not null
      group by d, landing_page
      order by d, cnt desc
    ) s
    group by s.d
  ),
  exit_top as (
    select s.d, jsonb_agg(jsonb_build_object('page', s.exit_page, 'count', cnt)
                          order by cnt desc) as top_json
    from (
      select d, exit_page, count(*) as cnt
      from sessions_in_range
      where not is_bot and exit_page is not null
      group by d, exit_page
      order by d, cnt desc
    ) s
    group by s.d
  ),
  sources_top as (
    select s.d, jsonb_agg(jsonb_build_object(
                            'source', coalesce(s.utm_source, '(direct)'),
                            'medium', coalesce(s.utm_medium, '(none)'),
                            'sessions', cnt) order by cnt desc) as top_json
    from (
      select d,
             utm_source, utm_medium,
             count(*) as cnt
      from sessions_in_range
      where not is_bot
      group by d, utm_source, utm_medium
      order by d, cnt desc
    ) s
    group by s.d
  ),
  countries as (
    select d, jsonb_object_agg(coalesce(country, 'unknown'), cnt) as obj
    from (
      select d, country, count(*) as cnt
      from sessions_in_range
      where not is_bot
      group by d, country
    ) c
    group by d
  ),
  devices as (
    select d, jsonb_object_agg(coalesce(device_type, 'unknown'), cnt) as obj
    from (
      select d, device_type, count(*) as cnt
      from sessions_in_range
      where not is_bot
      group by d, device_type
    ) c
    group by d
  )
  insert into public.analytics_marketplace_daily as amd (
    date,
    sessions_total, sessions_human, sessions_bot,
    unique_visitors_daily, unique_visitors_returning,
    page_views_total, page_views_human, events_total, events_bot,
    avg_session_duration_seconds, bounce_rate, pages_per_session,
    top_landing_pages, top_exit_pages, traffic_sources,
    country_breakdown, device_breakdown,
    computed_at, updated_at
  )
  select
    db.date,
    db.sessions_total, db.sessions_human, db.sessions_bot,
    db.unique_visitors_daily, db.unique_visitors_returning,
    coalesce(dec.page_views_total, 0),
    coalesce(dec.page_views_human, 0),
    coalesce(dec.events_total, 0),
    coalesce(dec.events_bot, 0),
    db.avg_session_duration_seconds,
    db.bounce_rate,
    db.pages_per_session,
    coalesce((select jsonb_agg(elem) from jsonb_array_elements(lt.top_json) with ordinality t(elem, ord) where ord <= 10), '[]'::jsonb),
    coalesce((select jsonb_agg(elem) from jsonb_array_elements(et.top_json) with ordinality t(elem, ord) where ord <= 10), '[]'::jsonb),
    coalesce((select jsonb_agg(elem) from jsonb_array_elements(st.top_json) with ordinality t(elem, ord) where ord <= 20), '[]'::jsonb),
    coalesce(co.obj, '{}'::jsonb),
    coalesce(de.obj, '{}'::jsonb),
    now(), now()
  from daily_basics db
  left join daily_event_counts dec on dec.d = db.date
  left join landing_top lt on lt.d = db.date
  left join exit_top    et on et.d = db.date
  left join sources_top st on st.d = db.date
  left join countries   co on co.d = db.date
  left join devices     de on de.d = db.date
  on conflict (date) do update set
    sessions_total            = excluded.sessions_total,
    sessions_human            = excluded.sessions_human,
    sessions_bot              = excluded.sessions_bot,
    unique_visitors_daily     = excluded.unique_visitors_daily,
    unique_visitors_returning = excluded.unique_visitors_returning,
    page_views_total          = excluded.page_views_total,
    page_views_human          = excluded.page_views_human,
    events_total              = excluded.events_total,
    events_bot                = excluded.events_bot,
    avg_session_duration_seconds = excluded.avg_session_duration_seconds,
    bounce_rate               = excluded.bounce_rate,
    pages_per_session         = excluded.pages_per_session,
    top_landing_pages         = excluded.top_landing_pages,
    top_exit_pages            = excluded.top_exit_pages,
    traffic_sources           = excluded.traffic_sources,
    country_breakdown         = excluded.country_breakdown,
    device_breakdown          = excluded.device_breakdown,
    computed_at               = excluded.computed_at,
    updated_at                = now();

  get diagnostics v_rows = row_count;

  insert into public.analytics_job_log (job_name, rows_processed, status, duration_ms, metadata)
  values (
    'aggregate_marketplace_daily',
    v_rows,
    'success',
    extract(milliseconds from clock_timestamp() - v_t0)::int,
    jsonb_build_object('range', jsonb_build_array(p_start_date, p_end_date))
  );

exception when others then
  insert into public.analytics_job_log (job_name, status, error_msg, duration_ms)
  values (
    'aggregate_marketplace_daily',
    'error',
    sqlerrm,
    extract(milliseconds from clock_timestamp() - v_t0)::int
  );
  raise;
end;
$$;

revoke execute on function public.aggregate_marketplace_daily(date, date) from public, anon, authenticated;
grant   execute on function public.aggregate_marketplace_daily(date, date) to service_role;
