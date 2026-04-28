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
  if p_start is null or p_end is null then
    raise exception 'p_start and p_end are required' using errcode = '22023';
  end if;
  if v_step_count is null or v_step_count = 0 then
    raise exception 'p_steps must be non-empty' using errcode = '22023';
  end if;
  if p_end <= p_start then
    raise exception 'p_end must be after p_start' using errcode = '22023';
  end if;
  if (select count(*) from unnest(p_steps)) <> (select count(distinct s) from unnest(p_steps) s) then
    raise exception 'p_steps must not contain duplicates' using errcode = '22023';
  end if;

  return query
  with bounded_events as (
    select e.session_id, e.event_type as et, e.created_at
    from public.analytics_events e
    where e.created_at >= p_start
      and e.created_at <  p_end
      and e.is_bot = false
      and e.session_id is not null
      and e.event_type = any(p_steps)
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
  -- Carry-forward: max contiguous step reached per session.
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

revoke execute on function public.get_funnel(text[], timestamptz, timestamptz) from public, anon, authenticated;
grant  execute on function public.get_funnel(text[], timestamptz, timestamptz) to authenticated;
