-- Daily-rotated salt for HMAC of truncated IP.
-- Edge function reads the row for current_date (cached 1h in memory) and inserts on miss.
-- Kept in a separate table so RLS can lock it down to service_role only.

create table if not exists public.analytics_salt_rotation (
  date       date primary key,
  salt       text not null,
  created_at timestamptz not null default now()
);

alter table public.analytics_salt_rotation enable row level security;

-- No select policy = no one but service_role can read the salt. Admins do not need it
-- (re-hashing for compliance is done via a service-role tool, not the dashboard).

-- pg_cron must already be enabled (used by analytics_pgcron_schedule earlier).
-- Job runs at 00:05 UTC daily; on conflict do nothing because the edge function
-- may have already inserted a row for the day.
select cron.schedule(
  'rotate-analytics-salt',
  '5 0 * * *',
  $$
    insert into public.analytics_salt_rotation(date, salt)
    values (current_date, encode(gen_random_bytes(32), 'base64'))
    on conflict (date) do nothing;
  $$
);

-- Seed today's salt so the edge function has something to read on first deploy.
insert into public.analytics_salt_rotation(date, salt)
values (current_date, encode(gen_random_bytes(32), 'base64'))
on conflict (date) do nothing;
