-- Phase 3 / Task 3.5b: extend the existing upsert RPCs to honor channel_group.
-- The edge function (Phase 2) already classifies and sends channel_group in the
-- payload, but the RPC bodies were authored before the column existed and
-- silently dropped the field. Re-create them adding channel_group.

CREATE OR REPLACE FUNCTION public.upsert_analytics_session(p jsonb, p_is_page_view boolean)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  v_now timestamptz := (p->>'ended_at')::timestamptz;
begin
  insert into public.analytics_session (
    session_id, visitor_id, user_id,
    started_at, ended_at, duration_seconds,
    ip_hash, ip_truncated,
    country, region, city,
    device_type, browser, os,
    landing_page, exit_page, pages_viewed, events_count, is_bounce,
    utm_source, utm_medium, utm_campaign, utm_term, utm_content,
    gclid, fbclid, referrer,
    is_bot, bot_reason,
    channel_group
  )
  values (
    (p->>'session_id')::uuid, (p->>'visitor_id')::uuid, nullif(p->>'user_id','')::uuid,
    (p->>'started_at')::timestamptz, v_now, 0,
    p->>'ip_hash', p->>'ip_truncated',
    p->>'country', p->>'region', p->>'city',
    p->>'device_type', p->>'browser', p->>'os',
    p->>'landing_page', p->>'exit_page', (p->>'pages_viewed')::int, (p->>'events_count')::int, null,
    p->>'utm_source', p->>'utm_medium', p->>'utm_campaign', p->>'utm_term', p->>'utm_content',
    p->>'gclid', p->>'fbclid', p->>'referrer',
    (p->>'is_bot')::boolean, p->>'bot_reason',
    p->>'channel_group'
  )
  on conflict (session_id) do update set
    ended_at         = greatest(public.analytics_session.ended_at, v_now),
    duration_seconds = greatest(0, extract(epoch from greatest(public.analytics_session.ended_at, v_now) - public.analytics_session.started_at)::int),
    events_count     = public.analytics_session.events_count + 1,
    pages_viewed     = public.analytics_session.pages_viewed + case when p_is_page_view then 1 else 0 end,
    exit_page        = coalesce(excluded.exit_page, public.analytics_session.exit_page),
    is_bounce        = (public.analytics_session.pages_viewed + case when p_is_page_view then 1 else 0 end = 1)
                       and (extract(epoch from greatest(public.analytics_session.ended_at, v_now) - public.analytics_session.started_at) < 10),
    channel_group    = coalesce(public.analytics_session.channel_group, excluded.channel_group);
end;
$function$;

CREATE OR REPLACE FUNCTION public.upsert_visitor_profile(p jsonb)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  v_session_id uuid := nullif(p->>'session_id','')::uuid;
  v_is_new_session boolean;
begin
  if v_session_id is null then
    v_is_new_session := false;
  else
    select not exists (
      select 1 from public.analytics_session where session_id = v_session_id
    ) into v_is_new_session;
  end if;

  insert into public.visitor_profile (
    visitor_id, first_seen_at, last_seen_at, total_sessions, total_events,
    first_utm_source, first_utm_medium, first_utm_campaign, first_utm_term, first_utm_content,
    first_referrer, first_landing_page, first_gclid, first_fbclid,
    last_utm_source, last_utm_medium, last_utm_campaign, last_utm_term, last_utm_content,
    last_referrer, last_landing_page, last_gclid, last_fbclid,
    last_device_type, last_browser, last_os,
    last_country, last_region, last_city,
    user_id, is_bot, updated_at,
    first_channel_group, last_channel_group
  )
  values (
    (p->>'visitor_id')::uuid, now(), (p->>'last_seen_at')::timestamptz, 1, 1,
    p->>'first_utm_source', p->>'first_utm_medium', p->>'first_utm_campaign', p->>'first_utm_term', p->>'first_utm_content',
    p->>'first_referrer', p->>'first_landing_page', p->>'first_gclid', p->>'first_fbclid',
    p->>'last_utm_source', p->>'last_utm_medium', p->>'last_utm_campaign', p->>'last_utm_term', p->>'last_utm_content',
    p->>'last_referrer', p->>'last_landing_page', p->>'last_gclid', p->>'last_fbclid',
    p->>'last_device_type', p->>'last_browser', p->>'last_os',
    p->>'last_country', p->>'last_region', p->>'last_city',
    nullif(p->>'user_id','')::uuid, (p->>'is_bot')::boolean, (p->>'updated_at')::timestamptz,
    p->>'first_channel_group', p->>'last_channel_group'
  )
  on conflict (visitor_id) do update set
    last_seen_at         = excluded.last_seen_at,
    total_sessions       = public.visitor_profile.total_sessions + (case when v_is_new_session then 1 else 0 end),
    total_events         = public.visitor_profile.total_events + 1,
    last_utm_source      = coalesce(excluded.last_utm_source,   public.visitor_profile.last_utm_source),
    last_utm_medium      = coalesce(excluded.last_utm_medium,   public.visitor_profile.last_utm_medium),
    last_utm_campaign    = coalesce(excluded.last_utm_campaign, public.visitor_profile.last_utm_campaign),
    last_utm_term        = coalesce(excluded.last_utm_term,     public.visitor_profile.last_utm_term),
    last_utm_content     = coalesce(excluded.last_utm_content,  public.visitor_profile.last_utm_content),
    last_referrer        = coalesce(excluded.last_referrer,     public.visitor_profile.last_referrer),
    last_landing_page    = coalesce(excluded.last_landing_page, public.visitor_profile.last_landing_page),
    last_gclid           = coalesce(excluded.last_gclid,        public.visitor_profile.last_gclid),
    last_fbclid          = coalesce(excluded.last_fbclid,       public.visitor_profile.last_fbclid),
    last_device_type     = coalesce(excluded.last_device_type,  public.visitor_profile.last_device_type),
    last_browser         = coalesce(excluded.last_browser,      public.visitor_profile.last_browser),
    last_os              = coalesce(excluded.last_os,           public.visitor_profile.last_os),
    last_country         = coalesce(excluded.last_country,      public.visitor_profile.last_country),
    last_region          = coalesce(excluded.last_region,       public.visitor_profile.last_region),
    last_city            = coalesce(excluded.last_city,         public.visitor_profile.last_city),
    user_id              = coalesce(excluded.user_id,           public.visitor_profile.user_id),
    last_channel_group   = coalesce(excluded.last_channel_group, public.visitor_profile.last_channel_group),
    updated_at           = now();
  -- first_* columns are intentionally NOT in the update set (first-touch is sticky).
end;
$function$;
