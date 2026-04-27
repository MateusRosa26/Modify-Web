-- Make upsert_visitor_profile increment total_sessions when the session_id
-- is not yet in analytics_session.
--
-- The edge function writes the visitor row BEFORE the session row, so checking
-- for the row's absence on visitor upsert tells us whether this is the first
-- event of a brand-new session for this visitor.
--
-- Safety: when the caller does NOT include session_id in the payload (legacy
-- edge function deployed before this migration), we treat the upsert as a
-- continuation and DO NOT increment total_sessions. New deploys include
-- session_id and get the correct increment.

create or replace function public.upsert_visitor_profile(p jsonb)
returns void
language plpgsql security definer set search_path = public as $$
declare
  v_session_id uuid := nullif(p->>'session_id','')::uuid;
  v_is_new_session boolean;
begin
  if v_session_id is null then
    -- No session_id sent → cannot tell. Stay backward-compatible by NOT bumping.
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
    user_id, is_bot, updated_at
  )
  values (
    (p->>'visitor_id')::uuid, now(), (p->>'last_seen_at')::timestamptz, 1, 1,
    p->>'first_utm_source', p->>'first_utm_medium', p->>'first_utm_campaign', p->>'first_utm_term', p->>'first_utm_content',
    p->>'first_referrer', p->>'first_landing_page', p->>'first_gclid', p->>'first_fbclid',
    p->>'last_utm_source', p->>'last_utm_medium', p->>'last_utm_campaign', p->>'last_utm_term', p->>'last_utm_content',
    p->>'last_referrer', p->>'last_landing_page', p->>'last_gclid', p->>'last_fbclid',
    p->>'last_device_type', p->>'last_browser', p->>'last_os',
    p->>'last_country', p->>'last_region', p->>'last_city',
    nullif(p->>'user_id','')::uuid, (p->>'is_bot')::boolean, (p->>'updated_at')::timestamptz
  )
  on conflict (visitor_id) do update set
    last_seen_at      = excluded.last_seen_at,
    total_sessions    = public.visitor_profile.total_sessions + (case when v_is_new_session then 1 else 0 end),
    total_events      = public.visitor_profile.total_events + 1,
    last_utm_source   = coalesce(excluded.last_utm_source,   public.visitor_profile.last_utm_source),
    last_utm_medium   = coalesce(excluded.last_utm_medium,   public.visitor_profile.last_utm_medium),
    last_utm_campaign = coalesce(excluded.last_utm_campaign, public.visitor_profile.last_utm_campaign),
    last_utm_term     = coalesce(excluded.last_utm_term,     public.visitor_profile.last_utm_term),
    last_utm_content  = coalesce(excluded.last_utm_content,  public.visitor_profile.last_utm_content),
    last_referrer     = coalesce(excluded.last_referrer,     public.visitor_profile.last_referrer),
    last_landing_page = coalesce(excluded.last_landing_page, public.visitor_profile.last_landing_page),
    last_gclid        = coalesce(excluded.last_gclid,        public.visitor_profile.last_gclid),
    last_fbclid       = coalesce(excluded.last_fbclid,       public.visitor_profile.last_fbclid),
    last_device_type  = coalesce(excluded.last_device_type,  public.visitor_profile.last_device_type),
    last_browser      = coalesce(excluded.last_browser,      public.visitor_profile.last_browser),
    last_os           = coalesce(excluded.last_os,           public.visitor_profile.last_os),
    last_country      = coalesce(excluded.last_country,      public.visitor_profile.last_country),
    last_region       = coalesce(excluded.last_region,       public.visitor_profile.last_region),
    last_city         = coalesce(excluded.last_city,         public.visitor_profile.last_city),
    user_id           = coalesce(excluded.user_id,           public.visitor_profile.user_id),
    updated_at        = now();
  -- first_* columns are intentionally NOT in the update set
end;
$$;
