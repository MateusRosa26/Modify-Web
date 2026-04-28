# Phase 1 — Rollback Procedure

**Use this if** the Phase 1 migrations cause production issues (table lock, RLS misfire, cron job misbehavior, FK cascade surprise) and you need to restore the previous state.

**Tested against:** migrations `20260426000001` through `20260426000010` from branch `phase1-collection-foundation`.

## What gets rolled back

| Migration | Artifact created |
|---|---|
| `20260426000001` | table `public.visitor_profile` + 3 indexes + 1 RLS policy |
| `20260426000002` | table `public.analytics_session` + 4 indexes + 1 RLS policy + FK to visitor_profile |
| `20260426000003` | table `public.analytics_salt_rotation` + cron job `rotate-analytics-salt` |
| `20260426000004` | 10 columns added to `public.analytics_events` + 4 indexes |
| `20260426000005` | table `public.analytics_rate_limit` + cron job `prune-analytics-rate-limit` |
| `20260426000007` | index `idx_session_user` on analytics_session(user_id) (advisor fix) |
| `20260426000008` + `20260426000009` | session_id FK on analytics_events — added then immediately dropped, no rollback needed |
| `20260426000010` | extended CHECK on `analytics_events.event_type` to allow 5 new Phase 1 types |

`pg_cron` and `pgcrypto` extensions are **NOT** dropped — they were created by other migrations earlier and are shared.

## Rollback in reverse order (safest)

Run the SQL below in the Supabase SQL Editor or via `psql`. Order matters: drop dependents before dependencies. Cascade is on FK chain so `cascade` is mostly defensive.

```sql
-- ============================================================
-- PHASE 1 ROLLBACK — execute as superuser / postgres role
-- Run in this exact order. Each block is idempotent.
-- ============================================================

begin;

-- 7/7 — restore original event_type CHECK (without Phase 1 types)
alter table public.analytics_events
  drop constraint if exists analytics_events_event_type_check;
alter table public.analytics_events
  add constraint analytics_events_event_type_check
  check (event_type in (
    'product_view','store_view','cart_add','order_review','sale',
    'cart_remove','wishlist_add','wishlist_remove',
    'checkout_start','checkout_step',
    'coupon_applied','coupon_removed',
    'search','filter_applied','payment_method_selected',
    'product_impression'
  ));

-- 6/7 — drop idx_session_user (added by 20260426000007)
drop index if exists public.idx_session_user;

-- (T08 + T09 cancel each other out — no FK to drop at this point)

-- 5/5 — analytics_rate_limit (table + cron)
do $$
begin
  perform cron.unschedule('prune-analytics-rate-limit');
exception when others then
  raise notice 'cron job prune-analytics-rate-limit not present (already removed?)';
end $$;
drop table if exists public.analytics_rate_limit cascade;

-- 4/5 — extend_analytics_events (drop only the columns we added)
alter table public.analytics_events
  drop column if exists session_id,
  drop column if exists visitor_id,
  drop column if exists page_url,
  drop column if exists page_path,
  drop column if exists page_title,
  drop column if exists referrer,
  drop column if exists duration_ms,
  drop column if exists scroll_depth,
  drop column if exists cta_id,
  drop column if exists is_bot;
-- Note: dropping columns also drops their indexes automatically.

-- 3/5 — analytics_salt_rotation (table + cron)
do $$
begin
  perform cron.unschedule('rotate-analytics-salt');
exception when others then
  raise notice 'cron job rotate-analytics-salt not present (already removed?)';
end $$;
drop table if exists public.analytics_salt_rotation cascade;

-- 2/5 — analytics_session (table — cascades to events.session_id FK if rebuilt later)
drop table if exists public.analytics_session cascade;

-- 1/5 — visitor_profile (table)
drop table if exists public.visitor_profile cascade;

-- ============================================================
-- Cleanup migration registry so future `supabase db push` picks
-- up the migrations cleanly if you fix them and re-apply.
-- ============================================================
delete from supabase_migrations.schema_migrations
where version in (
  '20260426000001',
  '20260426000002',
  '20260426000003',
  '20260426000004',
  '20260426000005',
  '20260426000007',
  '20260426000008',
  '20260426000009',
  '20260426000010'
);

commit;
```

## Verification after rollback

```sql
-- All four checks should return zero rows.
select 1 from information_schema.tables where table_schema = 'public'
  and table_name in ('visitor_profile', 'analytics_session', 'analytics_salt_rotation', 'analytics_rate_limit');

select column_name from information_schema.columns
where table_schema = 'public' and table_name = 'analytics_events'
  and column_name in ('session_id','visitor_id','page_url','page_path','page_title','referrer','duration_ms','scroll_depth','cta_id','is_bot');

select jobname from cron.job where jobname in ('rotate-analytics-salt', 'prune-analytics-rate-limit');

select version from supabase_migrations.schema_migrations
where version like '20260426%';
```

## Partial rollback

If only one migration is problematic, run only that block. They're independent except for FK chain:
- T02 depends on T01 (FK to visitor_profile).
- T04 depends on T01 + T02 (FKs to both).
- Rolling back T01 forces rollback of T02 and T04 (cascade will handle this).

## After rollback

1. The `analytics_events` table returns to its pre-Phase-1 schema. The legacy `event_data` JSONB column stays intact — no historical analytics data is lost.
2. The current production analytics flow (direct `supabase.from('analytics_events').insert(...)` from `useAnalytics`) continues to work as before. **No client-side rollback needed** because Phase 1 migrations alone are not visible to the client — the client refactor only happens in Phase 1 tasks T17+ which are still in development.
3. Edge function `ingest-analytics` is **NOT** deployed by these migrations alone (deploy is a separate manual step in Task 16/26). If it had been deployed and is now hitting missing tables, undeploy via Supabase dashboard.
4. To re-apply after fixing: edit the migration files on the integration branch, push to git, run `supabase db push` again.

## Disaster scenario: rollback during high traffic

If the issue is severe and you cannot wait for orderly rollback, the table-level workaround:

```sql
-- Disable the new RLS policies temporarily (allows writes through legacy code path).
alter table public.visitor_profile disable row level security;
alter table public.analytics_session disable row level security;
-- After this, decide: fix forward or run full rollback.
```

This is a last resort only — re-enable RLS as soon as the actual fix is in.
