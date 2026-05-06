import { useQuery } from '@tanstack/react-query';
import { supabase } from '@lib/supabase';

export interface VisitorProfileFull {
  visitorId: string;
  firstSeenAt: string;
  lastSeenAt: string;
  totalSessions: number;
  totalEvents: number;
  firstUtmSource: string | null;
  firstUtmMedium: string | null;
  firstUtmCampaign: string | null;
  firstUtmTerm: string | null;
  firstUtmContent: string | null;
  firstReferrer: string | null;
  firstLandingPage: string | null;
  firstGclid: string | null;
  firstFbclid: string | null;
  lastUtmSource: string | null;
  lastUtmMedium: string | null;
  lastUtmCampaign: string | null;
  lastUtmTerm: string | null;
  lastUtmContent: string | null;
  lastReferrer: string | null;
  lastLandingPage: string | null;
  lastGclid: string | null;
  lastFbclid: string | null;
  lastDeviceType: string | null;
  lastBrowser: string | null;
  lastOs: string | null;
  lastCountry: string | null;
  lastRegion: string | null;
  lastCity: string | null;
  userId: string | null;
  userEmail: string | null;
  userName: string | null;
  userRole: string | null;
  userAvatar: string | null;
  firstChannelGroup: string | null;
  lastChannelGroup: string | null;
}

export interface VisitorSession {
  sessionId: string;
  startedAt: string;
  durationSeconds: number | null;
  landingPage: string | null;
  exitPage: string | null;
  pagesViewed: number;
  eventsCount: number;
  utmSource: string | null;
  deviceType: string | null;
  country: string | null;
  isBounce: boolean | null;
  channelGroup: string | null;
  /** Ordered list of distinct page paths visited during the session, derived from page_view events. */
  pageJourney: string[];
}

export interface VisitorOrder {
  id: string;
  createdAt: string;
  totalAmount: number;
  status: string;
}

export interface VisitorDetail {
  profile: VisitorProfileFull | null;
  sessions: VisitorSession[];
  orders: VisitorOrder[];
}

export function useVisitorDetail(visitorId: string | undefined) {
  return useQuery({
    queryKey: ['admin-analytics', 'visitor-detail', visitorId],
    enabled: typeof visitorId === 'string' && visitorId.length > 0,
    staleTime: 60_000,
    queryFn: async (): Promise<VisitorDetail> => {
      if (!visitorId) return { profile: null, sessions: [], orders: [] };

      const profilePromise = supabase
        .from('v_visitor_with_user')
        .select('visitor_id, first_seen_at, last_seen_at, total_sessions, total_events, first_utm_source, first_utm_medium, first_utm_campaign, first_utm_term, first_utm_content, first_referrer, first_landing_page, first_gclid, first_fbclid, last_utm_source, last_utm_medium, last_utm_campaign, last_utm_term, last_utm_content, last_referrer, last_landing_page, last_gclid, last_fbclid, last_device_type, last_browser, last_os, last_country, last_region, last_city, user_id, user_email, user_name, user_role, user_avatar, first_channel_group, last_channel_group')
        .eq('visitor_id', visitorId)
        .maybeSingle();

      const sessionsPromise = supabase
        .from('analytics_session')
        .select('session_id, started_at, duration_seconds, landing_page, exit_page, pages_viewed, events_count, utm_source, device_type, country, is_bounce, channel_group')
        .eq('visitor_id', visitorId)
        .order('started_at', { ascending: false })
        .limit(200);

      const [{ data: profileRow, error: e1 }, { data: sessionRows, error: e2 }] = await Promise.all([profilePromise, sessionsPromise]);
      if (e1) throw e1;
      if (e2) throw e2;

      // Cast to a loose record so we can safely access columns that may not yet exist
      // in the view (gclid, fbclid, utm_term, utm_content) without TS errors.
      const pr = profileRow as Record<string, string | number | boolean | null | undefined> | null;

      const profile: VisitorProfileFull | null = pr ? {
        visitorId: pr.visitor_id as string,
        firstSeenAt: pr.first_seen_at as string,
        lastSeenAt: pr.last_seen_at as string,
        totalSessions: pr.total_sessions as number,
        totalEvents: pr.total_events as number,
        firstUtmSource: (pr.first_utm_source as string | null) ?? null,
        firstUtmMedium: (pr.first_utm_medium as string | null) ?? null,
        firstUtmCampaign: (pr.first_utm_campaign as string | null) ?? null,
        firstUtmTerm: (pr.first_utm_term as string | null) ?? null,
        firstUtmContent: (pr.first_utm_content as string | null) ?? null,
        firstReferrer: (pr.first_referrer as string | null) ?? null,
        firstLandingPage: (pr.first_landing_page as string | null) ?? null,
        firstGclid: (pr.first_gclid as string | null) ?? null,
        firstFbclid: (pr.first_fbclid as string | null) ?? null,
        lastUtmSource: (pr.last_utm_source as string | null) ?? null,
        lastUtmMedium: (pr.last_utm_medium as string | null) ?? null,
        lastUtmCampaign: (pr.last_utm_campaign as string | null) ?? null,
        lastUtmTerm: (pr.last_utm_term as string | null) ?? null,
        lastUtmContent: (pr.last_utm_content as string | null) ?? null,
        lastReferrer: (pr.last_referrer as string | null) ?? null,
        lastLandingPage: (pr.last_landing_page as string | null) ?? null,
        lastGclid: (pr.last_gclid as string | null) ?? null,
        lastFbclid: (pr.last_fbclid as string | null) ?? null,
        lastDeviceType: (pr.last_device_type as string | null) ?? null,
        lastBrowser: (pr.last_browser as string | null) ?? null,
        lastOs: (pr.last_os as string | null) ?? null,
        lastCountry: (pr.last_country as string | null) ?? null,
        lastRegion: (pr.last_region as string | null) ?? null,
        lastCity: (pr.last_city as string | null) ?? null,
        userId: (pr.user_id as string | null) ?? null,
        userEmail: (pr.user_email as string | null) ?? null,
        userName: (pr.user_name as string | null) ?? null,
        userRole: (pr.user_role as string | null) ?? null,
        userAvatar: (pr.user_avatar as string | null) ?? null,
        firstChannelGroup: (pr.first_channel_group as string | null) ?? null,
        lastChannelGroup: (pr.last_channel_group as string | null) ?? null,
      } : null;

      const sessionsRaw = (sessionRows as Array<{
        session_id: string; started_at: string; duration_seconds: number | null; landing_page: string | null; exit_page: string | null; pages_viewed: number; events_count: number; utm_source: string | null; device_type: string | null; country: string | null; is_bounce: boolean | null; channel_group: string | null;
      }> ?? []);

      // Fetch page_view events for these sessions in one round-trip.
      const sessionIds = sessionsRaw.map(r => r.session_id);
      const journeysBySession = new Map<string, string[]>();
      if (sessionIds.length > 0) {
        const { data: pvRows, error: ePv } = await supabase
          .from('analytics_events')
          .select('session_id, page_path, created_at')
          .in('session_id', sessionIds)
          .eq('event_type', 'page_view')
          .order('created_at', { ascending: true });
        if (ePv) throw ePv;
        for (const r of (pvRows as Array<{ session_id: string; page_path: string | null }> ?? [])) {
          if (!r.session_id || !r.page_path) continue;
          const path = r.page_path;
          const existing = journeysBySession.get(r.session_id);
          if (!existing) {
            journeysBySession.set(r.session_id, [path]);
          } else if (existing[existing.length - 1] !== path) {
            // Skip consecutive duplicates so reloads don't bloat the path.
            existing.push(path);
          }
        }
      }

      const sessions: VisitorSession[] = sessionsRaw.map(r => ({
        sessionId: r.session_id,
        startedAt: r.started_at,
        durationSeconds: r.duration_seconds,
        landingPage: r.landing_page,
        exitPage: r.exit_page,
        pagesViewed: r.pages_viewed,
        eventsCount: r.events_count,
        utmSource: r.utm_source,
        deviceType: r.device_type,
        country: r.country,
        isBounce: r.is_bounce,
        channelGroup: r.channel_group,
        pageJourney: journeysBySession.get(r.session_id) ?? [],
      }));

      let orders: VisitorOrder[] = [];
      if (profile?.userId) {
        const { data: orderRows, error: e3 } = await supabase
          .from('orders')
          .select('id, created_at, total_amount, status')
          .eq('user_id', profile.userId)
          .order('created_at', { ascending: false })
          .limit(50);
        if (e3) throw e3;
        orders = (orderRows as Array<{ id: string; created_at: string; total_amount: number; status: string }> ?? []).map(o => ({
          id: o.id,
          createdAt: o.created_at,
          totalAmount: Number(o.total_amount),
          status: o.status,
        }));
      }

      return { profile, sessions, orders };
    },
  });
}
