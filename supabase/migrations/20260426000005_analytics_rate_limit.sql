-- Sliding-window rate limit per ip_hash. The edge function inserts one row per
-- batch and counts rows in the last 5 minutes. Old rows are pruned by a pg_cron
-- job every hour to keep the table small (worst-case retention ~2h between runs).

-- Required extension (declared per-migration following project convention).
create extension if not exists pg_cron;

create table if not exists public.analytics_rate_limit (
  id          bigserial primary key,
  ip_hash     text not null,
  hit_at      timestamptz not null default now()
);

create index if not exists idx_rate_limit_iphash_hit
  on public.analytics_rate_limit(ip_hash, hit_at desc);

alter table public.analytics_rate_limit enable row level security;
-- service_role only; no policies.

select cron.schedule(
  'prune-analytics-rate-limit',
  '0 * * * *',
  $$
    delete from public.analytics_rate_limit
    where hit_at < now() - interval '1 hour';
  $$
);
