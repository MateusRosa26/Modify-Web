# Phase 3 — Verification Probes

Run each query in Supabase SQL Editor as an admin user. Expected outcomes are inline.

## 1. Marketplace daily rollup

```sql
select date, sessions_total, sessions_human, sessions_bot,
       unique_visitors_daily, bounce_rate, pages_per_session
from public.analytics_marketplace_daily
order by date desc limit 14;
```

Expected: rows for the last N days where Phase 1 has been live. `sessions_human + sessions_bot = sessions_total`.

## 2. Aggregation function on demand

```sql
select public.aggregate_marketplace_daily(current_date - 1, current_date - 1);
select * from public.analytics_marketplace_daily where date = current_date - 1;
```

Expected: `updated_at` in the last few seconds.

## 3. Realtime MV

```sql
select * from public.mv_analytics_realtime_24h order by hour_bucket;
select pg_size_pretty(pg_total_relation_size('public.mv_analytics_realtime_24h'));
```

Expected: 24 hour-bucket rows. Size < 1 MB.

## 4. Realtime via wrapper (admin-gated)

```sql
select * from public.get_realtime_24h();
```

Expected: same 24 rows. Non-admin call returns `Forbidden`.

## 5. Funnel

```sql
select * from public.get_funnel(
  array['page_view','product_view','cart_add','checkout_start','sale'],
  now() - interval '7 days',
  now()
);
```

Expected: 5 rows. Step 1 conversion = 100. Each subsequent step `<=` previous.

## 6. Acquisition tree

```sql
select * from public.get_acquisition_tree('last', now() - interval '7 days', now());
select * from public.get_acquisition_tree('first', now() - interval '7 days', now());
```

Expected: rows ordered by sessions desc. `sources` like `(direct)`, `google`, `instagram`, etc.

## 7. Cron health

```sql
select jobname, schedule, active
from cron.job
where jobname in ('agg-marketplace-daily','refresh-realtime-24h');

select job_name, status, ran_at, error_msg
from public.analytics_job_log
where job_name in ('aggregate_marketplace_daily','refresh_analytics_realtime_24h')
order by ran_at desc limit 10;
```

Expected: 2 active cron rows. Recent log entries within the last 5 minutes for the refresh, within the last 24h for the daily aggregate.

## 8. RLS posture

```sql
-- As anon (no admin): should error.
set local role anon;
select * from public.analytics_marketplace_daily limit 1;
reset role;
```

Expected: `permission denied` or empty result depending on policy evaluation.
