-- Daily-rotated salt for HMAC of truncated IP.
-- Edge function reads the row for current UTC date (cached 1h in memory) and inserts on miss.
-- Kept in a separate table so RLS can lock it down to service_role only.

-- Required extensions (declared per-migration following project convention).
create extension if not exists pg_cron;
create extension if not exists pgcrypto;

create table if not exists public.analytics_salt_rotation (
  date       date primary key,
  salt       text not null,
  created_at timestamptz not null default now()
);

alter table public.analytics_salt_rotation enable row level security;

-- No select policy = no one but service_role can read the salt. Admins do not need it
-- (re-hashing for compliance is done via a service-role tool, not the dashboard).

-- Job runs at 00:05 UTC daily. The cron body uses (now() at time zone 'UTC')::date
-- explicitly to avoid surprises if the database session timezone is ever changed.
-- on conflict do nothing because the edge function may have already inserted a row.
select cron.schedule(
  'rotate-analytics-salt',
  '5 0 * * *',
  $$
    insert into public.analytics_salt_rotation(date, salt)
    values ((now() at time zone 'UTC')::date, encode(gen_random_bytes(32), 'base64'))
    on conflict (date) do nothing;
  $$
);

-- Seed today's salt so the edge function has something to read on first deploy.
insert into public.analytics_salt_rotation(date, salt)
values ((now() at time zone 'UTC')::date, encode(gen_random_bytes(32), 'base64'))
on conflict (date) do nothing;
