-- Atomic rate-limit check + record in a single statement.
-- Resolves the TOCTOU between SELECT count(*) and INSERT in the previous
-- two-step approach (two concurrent batches at count=99 could both pass and
-- exceed the 100/5min budget).

create or replace function public.check_and_record_rate_limit(
  p_ip_hash text,
  p_window_seconds int default 300,
  p_max_batches int default 100
) returns boolean
language plpgsql security definer set search_path = public as $$
declare
  v_count int;
begin
  -- CTE keeps the count and the insert in a single atomic statement.
  with current_count as (
    select count(*)::int as n
      from public.analytics_rate_limit
     where ip_hash = p_ip_hash
       and hit_at >= now() - make_interval(secs => p_window_seconds)
  ),
  inserted as (
    insert into public.analytics_rate_limit (ip_hash)
    select p_ip_hash
      from current_count
     where current_count.n < p_max_batches
    returning 1
  )
  select n into v_count from current_count;

  return v_count < p_max_batches;
end;
$$;

revoke all on function public.check_and_record_rate_limit(text, int, int) from public;
grant execute on function public.check_and_record_rate_limit(text, int, int) to service_role;
