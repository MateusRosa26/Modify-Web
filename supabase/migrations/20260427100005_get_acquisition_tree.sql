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
  if p_start is null or p_end is null then
    raise exception 'p_start and p_end are required' using errcode = '22023';
  end if;
  if p_attribution not in ('first','last') then
    raise exception 'p_attribution must be first or last' using errcode = '22023';
  end if;
  if p_end <= p_start then
    raise exception 'p_end must be after p_start' using errcode = '22023';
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
    -- Revenue attributed to the converting session only (via session_conversions).
    -- Without this filter, a visitor with N sessions and one R$100 order would
    -- inflate revenue to N*100. See Phase 3 review notes for rationale.
    select a.session_id, coalesce(r.total_amount, 0) as amt
    from attributed a
    join session_conversions sc on sc.session_id = a.session_id
    left join lateral (
      select sum(o.total_amount)::numeric(14,2) as total_amount
      from public.orders o
      where o.user_id = a.user_id
        and o.created_at >= p_start
        and o.created_at <  p_end
        and o.status in ('PAYMENT_CONFIRMED','IN_PRODUCTION','READY_TO_SHIP','SHIPPED','DELIVERED','COMPLETED')
    ) r on true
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
    -- Average over sessions with non-null duration_seconds (Postgres avg() ignores NULLs).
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
  order by sessions desc, source asc, medium asc, campaign asc;
end;
$$;

revoke execute on function public.get_acquisition_tree(text, timestamptz, timestamptz) from public, anon, authenticated;
grant  execute on function public.get_acquisition_tree(text, timestamptz, timestamptz) to authenticated;
