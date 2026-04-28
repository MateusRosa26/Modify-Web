# Phase 3 — Aggregation & Derived Metrics Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build the SQL aggregation layer that powers the future admin analytics UI: a marketplace-wide daily rollup, a 24h realtime materialized view, and two RPC helpers (`get_funnel`, `get_acquisition_tree`). All wrapped in pg_cron schedules and locked behind `is_admin()` RLS.

**Architecture:** Source of truth stays at `analytics_session` + `analytics_events` (raw row level). Phase 3 adds a derived layer on top:
- A new `analytics_marketplace_daily` table (parallel to per-seller `analytics_daily_metrics`, but rolled up across the whole marketplace — sessions, uniques, bounce, exits, sources, geo, bots).
- A `mv_analytics_realtime_24h` materialized view bucketed hourly for fast realtime polling.
- Two RPC functions returning ready-to-render data shapes.
- pg_cron jobs: nightly aggregate at 02:00 UTC, MV refresh every 5 minutes.

We do NOT extend `analytics_daily_metrics` (per-seller) — site-wide rollups don't fit a per-seller key without polluting semantics. Backfill is **skipped** because Phase 1 was deployed 2026-04-26 and there's no pre-existing session/visitor data to backfill.

**Tech Stack:** PostgreSQL 15 (Supabase), pg_cron, plpgsql, JSONB. All migrations applied via Supabase Management API (per `feedback_supabase_remote_not_local.md` — never local Docker).

**Spec:** `docs/superpowers/specs/2026-04-26-admin-analytics-overhaul-design.md` (sections "Data Model", "Phase 3 — Aggregation & derived metrics").

**Branch:** `phase3-aggregation` (off `admin-analytics-phase1-2-merged`).

---

## File Structure

**New files:**
- `supabase/migrations/20260427100001_analytics_marketplace_daily.sql` — site-wide daily rollup table + indexes + RLS.
- `supabase/migrations/20260427100002_aggregate_marketplace_daily.sql` — `aggregate_marketplace_daily()` plpgsql function.
- `supabase/migrations/20260427100003_mv_analytics_realtime_24h.sql` — materialized view + `refresh_analytics_realtime_24h()` function + RLS.
- `supabase/migrations/20260427100004_get_funnel.sql` — `get_funnel(p_steps text[], p_start timestamptz, p_end timestamptz)` RPC.
- `supabase/migrations/20260427100005_get_acquisition_tree.sql` — `get_acquisition_tree(p_attribution text, p_start timestamptz, p_end timestamptz)` RPC.
- `supabase/migrations/20260427100006_analytics_phase3_pgcron.sql` — schedule nightly aggregate (02:00 UTC) + 5min MV refresh.
- `docs/superpowers/plans/PHASE3-VERIFICATION.md` — manual SQL probes used in Task 8.

**Modified files:** none. Phase 3 is purely additive at the DB layer.

---

## Conventions

- Every migration starts with a header comment: filename, purpose, rollback SQL inline.
- Every plpgsql function uses `SECURITY DEFINER` with explicit `SET search_path = public, pg_catalog` to prevent search_path injection.
- All new tables/MVs: `enable row level security`, insert/update/delete restricted to `service_role`, `select` restricted to `public.is_admin()`.
- Apply migrations via `supabase/functions/_shared` Management API helper or `curl`. Never assume local DB is running.
- After each migration, capture the verification query output (paste a 2-3 line excerpt into the commit message) so reviewers see the migration actually ran.
- Use `SUPABASE_ACCESS_TOKEN` from `.env` for Management API. Project ref: `ubbihsxoyvkprmtaqile` (per `reference_supabase_project.md`).

### Applying a migration via Management API

```bash
PROJECT_REF=ubbihsxoyvkprmtaqile
ACCESS_TOKEN=$(grep '^SUPABASE_ACCESS_TOKEN=' .env | cut -d= -f2)
SQL=$(cat supabase/migrations/20260427100001_analytics_marketplace_daily.sql | jq -Rs .)

curl -sS -X POST \
  "https://api.supabase.com/v1/projects/${PROJECT_REF}/database/query" \
  -H "Authorization: Bearer ${ACCESS_TOKEN}" \
  -H "Content-Type: application/json" \
  -d "{\"query\": ${SQL}}" | jq .
```

Use this pattern in every "Apply" step below. Replace the migration filename per task.

---

## Task 1: `analytics_marketplace_daily` table

**Files:**
- Create: `supabase/migrations/20260427100001_analytics_marketplace_daily.sql`

**Why:** Site-wide daily rollup. Per-seller `analytics_daily_metrics` already exists and stays untouched; this is a separate table because the metrics it stores (unique visitors across the whole marketplace, traffic sources for the entire site, country breakdown, bot percentage) are not seller-scoped.

- [ ] **Step 1: Write the migration**

```sql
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
```

- [ ] **Step 2: Apply via Management API**

Use the curl pattern in the Conventions section.

Expected response: `[{"status":"success"}]` or empty array.

- [ ] **Step 3: Verify**

```bash
curl -sS -X POST "https://api.supabase.com/v1/projects/${PROJECT_REF}/database/query" \
  -H "Authorization: Bearer ${ACCESS_TOKEN}" \
  -H "Content-Type: application/json" \
  -d '{"query": "select column_name, data_type from information_schema.columns where table_schema = '"'"'public'"'"' and table_name = '"'"'analytics_marketplace_daily'"'"' order by ordinal_position;"}' \
  | jq '.[].column_name'
```

Expected: 18 column names in the order defined above.

- [ ] **Step 4: Verify RLS posture**

```sql
select polname, polcmd from pg_policy
where polrelid = 'public.analytics_marketplace_daily'::regclass;
```

Expected one row: `amd_select_admin / r` (SELECT).

- [ ] **Step 5: Commit**

```bash
git add supabase/migrations/20260427100001_analytics_marketplace_daily.sql
git commit -m "feat(analytics/phase3): analytics_marketplace_daily table"
```

---

## Task 2: `aggregate_marketplace_daily()` function

**Files:**
- Create: `supabase/migrations/20260427100002_aggregate_marketplace_daily.sql`

**Why:** Computes one row in `analytics_marketplace_daily` per date in the input range. Idempotent (UPSERT). Reads from `analytics_session` (already enriched: `is_bot`, `country`, `device_type`, `landing_page`, `exit_page`, `duration_seconds`, `is_bounce`, `pages_viewed`, UTM fields, `visitor_id`) and `analytics_events` (for raw page_view counts).

The function emits `top_landing_pages` / `top_exit_pages` as `[{page, count}]` (top 10), `traffic_sources` as `[{source, medium, sessions, conversions}]` (top 20), `country_breakdown` and `device_breakdown` as flat `{key: count}` JSON objects.

A "returning visitor" is a `visitor_id` that has at least one earlier session before this date — checked with `min(started_at) over (partition by visitor_id) < date_start`.

- [ ] **Step 1: Write the migration**

```sql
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

revoke all on function public.aggregate_marketplace_daily(date, date) from public;
grant execute on function public.aggregate_marketplace_daily(date, date) to service_role;
```

- [ ] **Step 2: Apply via Management API**

Same pattern as Task 1.

- [ ] **Step 3: Smoke test the function**

Run yesterday's aggregation:

```sql
select public.aggregate_marketplace_daily(current_date - 1, current_date - 1);
select * from public.analytics_marketplace_daily where date = current_date - 1;
select * from public.analytics_job_log
  where job_name = 'aggregate_marketplace_daily' order by ran_at desc limit 1;
```

Expected: one row in `analytics_marketplace_daily` for yesterday, one success entry in `analytics_job_log`.

If yesterday had no sessions (entirely possible — Phase 1 just rolled out), the table will have zero rows for yesterday. That's correct behavior; the CTE only emits dates where sessions exist. To verify the function doesn't error on empty input, also run:

```sql
select public.aggregate_marketplace_daily(date '1970-01-01', date '1970-01-01');
```

Expected: `success` log entry, zero rows inserted.

- [ ] **Step 4: Verify idempotency**

Run the same call twice and confirm the row count and `updated_at` reflect both runs:

```sql
select date, sessions_total, updated_at
from public.analytics_marketplace_daily
where date = current_date - 1;
```

Expected: `updated_at` advances; numbers identical.

- [ ] **Step 5: Commit**

```bash
git add supabase/migrations/20260427100002_aggregate_marketplace_daily.sql
git commit -m "feat(analytics/phase3): aggregate_marketplace_daily() function"
```

---

## Task 3: `mv_analytics_realtime_24h` materialized view + refresh function

**Files:**
- Create: `supabase/migrations/20260427100003_mv_analytics_realtime_24h.sql`

**Why:** The realtime admin page polls every 30s. Scanning `analytics_events` for the last 24h on each load would be wasteful. The MV pre-aggregates one row per (hour bucket, top metric) so reads are <50ms. Refreshed every 5 minutes by pg_cron (Task 6).

`refresh_analytics_realtime_24h()` is a wrapper so the cron job has a single named function to call.

- [ ] **Step 1: Write the migration**

```sql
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

revoke all on function public.get_realtime_24h() from public;
grant execute on function public.get_realtime_24h() to authenticated;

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

revoke all on function public.refresh_analytics_realtime_24h() from public;
grant execute on function public.refresh_analytics_realtime_24h() to service_role;
```

- [ ] **Step 2: Apply via Management API**

- [ ] **Step 3: Initial population + verify**

```sql
-- First refresh CANNOT use CONCURRENTLY (no pre-existing data).
-- Do a non-concurrent refresh once:
refresh materialized view public.mv_analytics_realtime_24h;

-- Then verify:
select count(*) from public.mv_analytics_realtime_24h;
select * from public.mv_analytics_realtime_24h order by hour_bucket;
```

Expected: 24 rows (one per hour bucket for last 24h), even if all metrics are zero.

- [ ] **Step 4: Verify the wrapper function works after first refresh**

```sql
select public.refresh_analytics_realtime_24h();
select * from public.analytics_job_log
  where job_name = 'refresh_analytics_realtime_24h' order by ran_at desc limit 1;
```

Expected: success entry.

- [ ] **Step 5: Verify admin-gated read**

As an admin user, calling `select public.get_realtime_24h()` should return rows. As a non-admin, it should raise `Forbidden`. Verify by running the function with an `auth.uid()` that maps to a non-admin (skip this if no test session is available; the policy is straightforward).

- [ ] **Step 6: Commit**

```bash
git add supabase/migrations/20260427100003_mv_analytics_realtime_24h.sql
git commit -m "feat(analytics/phase3): mv_analytics_realtime_24h + refresh helper"
```

---

## Task 4: `get_funnel(p_steps, p_start, p_end)` RPC

**Files:**
- Create: `supabase/migrations/20260427100004_get_funnel.sql`

**Why:** Powers the configurable funnel on the future Behavior page. Input: an ordered array of event types (e.g. `ARRAY['page_view','product_view','cart_add','checkout_start','sale']`) and a date window. Output: one row per step with `step_index`, `event_type`, `unique_sessions_reached`, and `conversion_from_previous`.

A "session reaches step N" if at least one event of `p_steps[N]` occurred in that session and at least one event of `p_steps[N-1]` happened before it (same session, lower `created_at`). This matches the spec's funnel semantics.

- [ ] **Step 1: Write the migration**

```sql
-- supabase/migrations/20260427100004_get_funnel.sql
-- Returns sequential funnel reach counts. Sessions must hit each step in order.
-- Rollback: drop function public.get_funnel(text[], timestamptz, timestamptz);

create or replace function public.get_funnel(
  p_steps text[],
  p_start timestamptz,
  p_end   timestamptz
)
returns table (
  step_index               int,
  event_type               text,
  unique_sessions_reached  bigint,
  conversion_from_previous numeric(5,2)
)
language plpgsql
stable
security definer
set search_path = public, pg_catalog
as $$
declare
  v_step_count int := array_length(p_steps, 1);
begin
  if not public.is_admin() then
    raise exception 'Forbidden' using errcode = '42501';
  end if;
  if v_step_count is null or v_step_count = 0 then
    raise exception 'p_steps must be non-empty';
  end if;
  if p_end <= p_start then
    raise exception 'p_end must be after p_start';
  end if;

  return query
  with bounded_events as (
    select session_id, event_type as et, created_at
    from public.analytics_events
    where created_at >= p_start
      and created_at <  p_end
      and is_bot = false
      and session_id is not null
      and event_type = any(p_steps)
  ),
  step_first_hit as (
    -- For each (session, step), the earliest time that step's event occurred.
    select
      session_id,
      array_position(p_steps, et) as step_idx,
      min(created_at) as first_at
    from bounded_events
    group by session_id, array_position(p_steps, et)
  ),
  reachable as (
    -- A session reaches step N iff it has step_first_hit for steps 1..N
    -- and step N's first_at >= step (N-1)'s first_at.
    select
      s.session_id,
      s.step_idx,
      s.first_at,
      lag(s.first_at) over (partition by s.session_id order by s.step_idx) as prev_at,
      lag(s.step_idx) over (partition by s.session_id order by s.step_idx) as prev_idx
    from step_first_hit s
  ),
  qualified as (
    -- A row is "qualified" for step N if the previous step is N-1 and prev_at <= first_at.
    select session_id, step_idx
    from reachable
    where step_idx = 1
       or (prev_idx = step_idx - 1 and prev_at <= first_at)
  ),
  -- Carry-forward: if a session is qualified for step N, it's qualified for steps 1..N
  -- (already true because qualified rows are produced step by step), but we need the max
  -- contiguous step reached per session.
  contiguous as (
    select session_id, max(step_idx) as max_step
    from qualified
    group by session_id
    having
      -- Ensure contiguity: count(distinct step_idx) = max_step (no gaps).
      count(distinct step_idx) = max(step_idx)
  ),
  per_step as (
    select gs.step_idx,
           p_steps[gs.step_idx] as et,
           count(c.session_id) filter (where c.max_step >= gs.step_idx) as sessions_reached
    from generate_series(1, v_step_count) gs(step_idx)
    left join contiguous c on c.max_step >= gs.step_idx
    group by gs.step_idx
  )
  select
    ps.step_idx,
    ps.et,
    ps.sessions_reached,
    case
      when ps.step_idx = 1 then 100.00::numeric(5,2)
      else coalesce(round(
        100.0 * ps.sessions_reached
        / nullif(lag(ps.sessions_reached) over (order by ps.step_idx), 0)
      , 2), 0)::numeric(5,2)
    end as conversion_from_previous
  from per_step ps
  order by ps.step_idx;
end;
$$;

revoke all on function public.get_funnel(text[], timestamptz, timestamptz) from public;
grant execute on function public.get_funnel(text[], timestamptz, timestamptz) to authenticated;
```

- [ ] **Step 2: Apply via Management API**

- [ ] **Step 3: Smoke test**

```sql
-- Should return 5 rows even if all counts are zero (no events yet).
select * from public.get_funnel(
  array['page_view','product_view','cart_add','checkout_start','sale'],
  now() - interval '7 days',
  now()
);
```

Expected: 5 rows (`step_index` 1..5), step 1 has `conversion_from_previous = 100.00`.

- [ ] **Step 4: Negative cases**

```sql
-- Empty array
select * from public.get_funnel(array[]::text[], now() - interval '1 day', now());
-- Expected: ERROR p_steps must be non-empty

-- Inverted range
select * from public.get_funnel(array['page_view'], now(), now() - interval '1 day');
-- Expected: ERROR p_end must be after p_start
```

- [ ] **Step 5: Commit**

```bash
git add supabase/migrations/20260427100004_get_funnel.sql
git commit -m "feat(analytics/phase3): get_funnel() RPC"
```

---

## Task 5: `get_acquisition_tree(p_attribution, p_start, p_end)` RPC

**Files:**
- Create: `supabase/migrations/20260427100005_get_acquisition_tree.sql`

**Why:** Powers the hierarchical sources table on the future Acquisition page. Returns one row per `(source, medium, campaign)` tuple with sessions / unique visitors / bounce rate / conversions / revenue / CVR%. Conversions: count of sessions where the visitor produced an `order_review` or `sale` event in-window. Revenue: sum of `total_amount` from joined `orders` for those visitors.

`p_attribution` is `'first'` (use `visitor_profile.first_*`) or `'last'` (use `analytics_session.utm_*`).

- [ ] **Step 1: Write the migration**

```sql
-- supabase/migrations/20260427100005_get_acquisition_tree.sql
-- Returns hierarchical UTM breakdown with conversion + revenue.
-- p_attribution: 'first' (visitor_profile.first_*) or 'last' (analytics_session.utm_*).
-- Rollback: drop function public.get_acquisition_tree(text, timestamptz, timestamptz);

create or replace function public.get_acquisition_tree(
  p_attribution text,
  p_start timestamptz,
  p_end   timestamptz
)
returns table (
  source       text,
  medium       text,
  campaign     text,
  sessions     bigint,
  unique_visitors bigint,
  bounce_rate     numeric(5,2),
  avg_duration_seconds int,
  conversions  bigint,
  revenue      numeric(14,2),
  cvr          numeric(5,2)
)
language plpgsql
stable
security definer
set search_path = public, pg_catalog
as $$
begin
  if not public.is_admin() then
    raise exception 'Forbidden' using errcode = '42501';
  end if;
  if p_attribution not in ('first','last') then
    raise exception 'p_attribution must be first or last';
  end if;
  if p_end <= p_start then
    raise exception 'p_end must be after p_start';
  end if;

  return query
  with attributed as (
    select
      s.session_id,
      s.visitor_id,
      s.user_id,
      s.duration_seconds,
      s.is_bounce,
      case when p_attribution = 'first' then coalesce(vp.first_utm_source,   '(direct)')
                                        else coalesce(s.utm_source,          '(direct)') end as src,
      case when p_attribution = 'first' then coalesce(vp.first_utm_medium,   '(none)')
                                        else coalesce(s.utm_medium,          '(none)') end   as med,
      case when p_attribution = 'first' then coalesce(vp.first_utm_campaign, '(none)')
                                        else coalesce(s.utm_campaign,        '(none)') end   as cmp
    from public.analytics_session s
    left join public.visitor_profile vp on vp.visitor_id = s.visitor_id
    where s.started_at >= p_start
      and s.started_at <  p_end
      and s.is_bot = false
  ),
  session_conversions as (
    select distinct e.session_id
    from public.analytics_events e
    where e.created_at >= p_start
      and e.created_at <  p_end
      and e.is_bot = false
      and e.event_type in ('order_review','sale')
  ),
  visitor_revenue as (
    -- Revenue attributed to the visitor's logged-in user_id, in window.
    select a.session_id, coalesce(o.total_amount, 0) as amt
    from attributed a
    left join lateral (
      select sum(o.total_amount)::numeric(14,2) as total_amount
      from public.orders o
      where o.user_id = a.user_id
        and o.created_at >= p_start
        and o.created_at <  p_end
        and o.status in ('PAYMENT_CONFIRMED','IN_PRODUCTION','READY_TO_SHIP','SHIPPED','DELIVERED','COMPLETED')
    ) o on true
    where a.user_id is not null
  )
  select
    a.src as source,
    a.med as medium,
    a.cmp as campaign,
    count(*)                                                               as sessions,
    count(distinct a.visitor_id)                                           as unique_visitors,
    coalesce(round(
      100.0 * count(*) filter (where a.is_bounce)
      / nullif(count(*), 0)
    , 2), 0)::numeric(5,2)                                                  as bounce_rate,
    coalesce(round(avg(a.duration_seconds))::int, 0)                       as avg_duration_seconds,
    count(distinct a.session_id) filter (where sc.session_id is not null)  as conversions,
    coalesce(sum(vr.amt), 0)::numeric(14,2)                                as revenue,
    coalesce(round(
      100.0 * count(distinct a.session_id) filter (where sc.session_id is not null)
      / nullif(count(*), 0)
    , 2), 0)::numeric(5,2)                                                  as cvr
  from attributed a
  left join session_conversions sc on sc.session_id = a.session_id
  left join visitor_revenue   vr on vr.session_id = a.session_id
  group by a.src, a.med, a.cmp
  order by sessions desc;
end;
$$;

revoke all on function public.get_acquisition_tree(text, timestamptz, timestamptz) from public;
grant execute on function public.get_acquisition_tree(text, timestamptz, timestamptz) to authenticated;
```

- [ ] **Step 2: Apply via Management API**

- [ ] **Step 3: Smoke test (last-touch)**

```sql
select * from public.get_acquisition_tree('last', now() - interval '7 days', now()) limit 20;
```

Expected: 0+ rows, sorted by sessions desc. With no data, returns zero rows (not an error).

- [ ] **Step 4: Smoke test (first-touch)**

```sql
select * from public.get_acquisition_tree('first', now() - interval '7 days', now()) limit 20;
```

Expected: same shape; values may differ once visitors return with new UTMs.

- [ ] **Step 5: Negative cases**

```sql
select * from public.get_acquisition_tree('multi', now() - interval '1d', now());
-- Expected: ERROR p_attribution must be first or last

select * from public.get_acquisition_tree('last', now(), now() - interval '1d');
-- Expected: ERROR p_end must be after p_start
```

- [ ] **Step 6: Commit**

```bash
git add supabase/migrations/20260427100005_get_acquisition_tree.sql
git commit -m "feat(analytics/phase3): get_acquisition_tree() RPC"
```

---

## Task 6: pg_cron schedule

**Files:**
- Create: `supabase/migrations/20260427100006_analytics_phase3_pgcron.sql`

**Why:** Three jobs:
1. **`agg-marketplace-daily`** — runs at 02:15 UTC daily (after the existing `aggregate_daily_metrics` at 02:00 UTC, so per-seller and marketplace use the same upstream events).
2. **`refresh-realtime-24h`** — runs every 5 minutes.

We do NOT cancel or modify the existing per-seller cron jobs. We only add new ones.

- [ ] **Step 1: Write the migration**

```sql
-- supabase/migrations/20260427100006_analytics_phase3_pgcron.sql
-- Schedule Phase 3 jobs. Idempotent: unschedule by name first if present.
-- Rollback:
--   select cron.unschedule('agg-marketplace-daily');
--   select cron.unschedule('refresh-realtime-24h');

do $$
declare
  v_jobid bigint;
begin
  -- Unschedule if already present (idempotent re-runs).
  for v_jobid in
    select jobid from cron.job
    where jobname in ('agg-marketplace-daily','refresh-realtime-24h')
  loop
    perform cron.unschedule(v_jobid);
  end loop;
end$$;

select cron.schedule(
  'agg-marketplace-daily',
  '15 2 * * *',
  $cron$ select public.aggregate_marketplace_daily(); $cron$
);

select cron.schedule(
  'refresh-realtime-24h',
  '*/5 * * * *',
  $cron$ select public.refresh_analytics_realtime_24h(); $cron$
);
```

- [ ] **Step 2: Apply via Management API**

- [ ] **Step 3: Verify the jobs exist**

```sql
select jobname, schedule, command, active
from cron.job
where jobname in ('agg-marketplace-daily','refresh-realtime-24h')
order by jobname;
```

Expected: 2 rows, `active = true`.

- [ ] **Step 4: Verify a refresh actually ran (wait 5+ minutes after deploy)**

```sql
select * from public.analytics_job_log
where job_name in ('refresh_analytics_realtime_24h','aggregate_marketplace_daily')
order by ran_at desc limit 5;
```

Expected: at least one `refresh_analytics_realtime_24h / success` row within 5 minutes of the cron schedule.

- [ ] **Step 5: Commit**

```bash
git add supabase/migrations/20260427100006_analytics_phase3_pgcron.sql
git commit -m "feat(analytics/phase3): pg_cron jobs for marketplace daily + realtime refresh"
```

---

## Task 7: End-to-end verification document

**Files:**
- Create: `docs/superpowers/plans/PHASE3-VERIFICATION.md`

**Why:** A single page that lists the SQL probes a reviewer can paste into Supabase Studio to confirm Phase 3 is alive. Saves the next person from re-deriving the queries.

- [ ] **Step 1: Write the verification doc**

```markdown
# Phase 3 — Verification Probes

Run each query in Supabase SQL Editor as an admin user. Expected outcomes are inline.

## 1. Marketplace daily rollup

\`\`\`sql
select date, sessions_total, sessions_human, sessions_bot,
       unique_visitors_daily, bounce_rate, pages_per_session
from public.analytics_marketplace_daily
order by date desc limit 14;
\`\`\`

Expected: rows for the last N days where Phase 1 has been live. `sessions_human + sessions_bot = sessions_total`.

## 2. Aggregation function on demand

\`\`\`sql
select public.aggregate_marketplace_daily(current_date - 1, current_date - 1);
select * from public.analytics_marketplace_daily where date = current_date - 1;
\`\`\`

Expected: `updated_at` in the last few seconds.

## 3. Realtime MV

\`\`\`sql
select * from public.mv_analytics_realtime_24h order by hour_bucket;
select pg_size_pretty(pg_total_relation_size('public.mv_analytics_realtime_24h'));
\`\`\`

Expected: 24 hour-bucket rows. Size < 1 MB.

## 4. Realtime via wrapper (admin-gated)

\`\`\`sql
select * from public.get_realtime_24h();
\`\`\`

Expected: same 24 rows. Non-admin call returns `Forbidden`.

## 5. Funnel

\`\`\`sql
select * from public.get_funnel(
  array['page_view','product_view','cart_add','checkout_start','sale'],
  now() - interval '7 days',
  now()
);
\`\`\`

Expected: 5 rows. Step 1 conversion = 100. Each subsequent step `<=` previous.

## 6. Acquisition tree

\`\`\`sql
select * from public.get_acquisition_tree('last', now() - interval '7 days', now());
select * from public.get_acquisition_tree('first', now() - interval '7 days', now());
\`\`\`

Expected: rows ordered by sessions desc. `sources` like `(direct)`, `google`, `instagram`, etc.

## 7. Cron health

\`\`\`sql
select jobname, schedule, active
from cron.job
where jobname in ('agg-marketplace-daily','refresh-realtime-24h');

select job_name, status, ran_at, error_msg
from public.analytics_job_log
where job_name in ('aggregate_marketplace_daily','refresh_analytics_realtime_24h')
order by ran_at desc limit 10;
\`\`\`

Expected: 2 active cron rows. Recent log entries within the last 5 minutes for the refresh, within the last 24h for the daily aggregate.

## 8. RLS posture

\`\`\`sql
-- As anon (no admin): should error.
set local role anon;
select * from public.analytics_marketplace_daily limit 1;
reset role;
\`\`\`

Expected: `permission denied` or empty result depending on policy evaluation.
```

- [ ] **Step 2: Commit**

```bash
git add docs/superpowers/plans/PHASE3-VERIFICATION.md
git commit -m "docs(analytics/phase3): verification probes"
```

---

## Task 8: End-to-end smoke run

**Files:** none (run-only).

**Why:** Phase 1+2 produced sessions; Phase 3 must turn them into rollups and serve them via RPCs.

- [ ] **Step 1: Generate at least one human session**

In a real browser (incognito + UTM URL):

```
http://localhost:8080/?utm_source=phase3-test&utm_medium=manual&utm_campaign=smoke
```

Navigate at least 2 pages, click a marked CTA, wait 7 seconds for the queue to flush.

- [ ] **Step 2: Confirm session arrived**

```sql
select session_id, visitor_id, started_at, landing_page, exit_page,
       pages_viewed, utm_source, country, is_bot
from public.analytics_session
order by started_at desc limit 5;
```

Expected: a row with `utm_source = 'phase3-test'`, `is_bot = false`.

- [ ] **Step 2: Force the rollup for today**

```sql
select public.aggregate_marketplace_daily(current_date, current_date);
select * from public.analytics_marketplace_daily where date = current_date;
```

Expected: a row for today; `traffic_sources` JSONB contains `phase3-test`.

- [ ] **Step 3: Force a realtime refresh**

```sql
select public.refresh_analytics_realtime_24h();
select * from public.mv_analytics_realtime_24h
where hour_bucket >= now() - interval '2 hours'
order by hour_bucket;
```

Expected: the most recent hour bucket has `sessions_human >= 1`.

- [ ] **Step 4: Funnel probe**

```sql
select * from public.get_funnel(
  array['page_view','cta_click'],
  now() - interval '1 hour',
  now()
);
```

Expected: step 1 (`page_view`) reach >= step 2 (`cta_click`).

- [ ] **Step 5: Acquisition probe**

```sql
select * from public.get_acquisition_tree('last', now() - interval '1 hour', now())
where source = 'phase3-test';
```

Expected: one row with `sessions = 1`.

- [ ] **Step 6: Run full test suite**

```bash
npm run test
```

Expected: same baseline as before Phase 3 (29 pre-existing failures, 0 new failures). Phase 3 added no client code, so test count should be unchanged.

- [ ] **Step 7: Lint**

```bash
npm run lint 2>&1 | tail -5
```

Expected: same baseline (3985 problems, none net new from this branch). The Phase 3 work is SQL-only and is not linted.

- [ ] **Step 8: Commit any docs changes if smoke uncovered issues**

```bash
git add docs/superpowers/plans/PHASE3-VERIFICATION.md
git commit -m "docs(analytics/phase3): tweak verification after smoke run"
```

(Skip if no changes.)

---

## Done When

- [ ] `analytics_marketplace_daily` exists with 18 columns + RLS gating SELECT to `is_admin()`.
- [ ] `aggregate_marketplace_daily()` populates the table; idempotent; logs to `analytics_job_log`.
- [ ] `mv_analytics_realtime_24h` returns 24 hour buckets.
- [ ] `get_realtime_24h()` is admin-gated; non-admin call errors.
- [ ] `get_funnel()` returns ordered step rows with conversion percentages.
- [ ] `get_acquisition_tree('first'|'last', ...)` returns hierarchical UTM breakdown with conversions and revenue.
- [ ] pg_cron jobs `agg-marketplace-daily` (02:15 UTC) and `refresh-realtime-24h` (every 5min) exist and run successfully (verified via `analytics_job_log`).
- [ ] Verification doc at `docs/superpowers/plans/PHASE3-VERIFICATION.md` lists the probes.
- [ ] End-to-end smoke (Task 8) shows a manually generated session flowing into both `analytics_marketplace_daily` and `mv_analytics_realtime_24h`.

---

## What this Phase does NOT do

- **No client code.** All client-side analytics work was completed in Phases 1+2.
- **No backfill.** Phase 1 deployed 2026-04-26; pre-existing `analytics_events` rows lack `session_id`/`visitor_id` FKs and don't fit the new session/visitor model. Backfill of legacy data is intentionally skipped (the `T25` script in Phase 1 already handles `visitor_profile` from legacy event_data; sessions are not recoverable).
- **No admin UI.** That is Phase 4.
- **No drill-down (sessions/visitors explorers).** That is Phase 5.

---

## Rollback Plan

If Phase 3 needs to be rolled back, run in this order:

```sql
-- Stop the cron jobs first.
select cron.unschedule('agg-marketplace-daily');
select cron.unschedule('refresh-realtime-24h');

-- Drop the RPCs.
drop function if exists public.get_acquisition_tree(text, timestamptz, timestamptz);
drop function if exists public.get_funnel(text[], timestamptz, timestamptz);
drop function if exists public.refresh_analytics_realtime_24h();
drop function if exists public.get_realtime_24h();

-- Drop the MV.
drop materialized view if exists public.mv_analytics_realtime_24h;

-- Drop the aggregate function and table.
drop function if exists public.aggregate_marketplace_daily(date, date);
drop table if exists public.analytics_marketplace_daily;
```

The per-seller `analytics_daily_metrics`, `aggregate_daily_metrics()`, and existing pg_cron jobs are untouched and continue to function.
