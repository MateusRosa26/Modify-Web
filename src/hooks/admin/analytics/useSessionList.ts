import { useQuery } from '@tanstack/react-query';
import { supabase } from '@lib/supabase';
import { useAnalyticsFilters } from './useAnalyticsFilters';
import { deriveOutcome, type Outcome } from '@components/admin/analytics';

const JOURNEY_MAX = 4;
const PAGINATION_LIMIT_SKIP_JOIN = 100;

export interface SessionRow {
  sessionId: string;
  visitorId: string;
  startedAt: string;
  durationSeconds: number | null;
  landingPage: string | null;
  exitPage: string | null;
  pagesViewed: number;
  eventsCount: number;
  utmSource: string | null;
  channelGroup: string | null;
  deviceType: string | null;
  country: string | null;
  isBounce: boolean | null;
  // identity (null when anonymous or not resolved)
  userId: string | null;
  userEmail: string | null;
  userName: string | null;
  // outcome inputs
  pageJourney: string[];
  hasSale: boolean;
  hasCartAdd: boolean;
}

interface RawRow {
  session_id: string;
  visitor_id: string;
  started_at: string;
  duration_seconds: number | null;
  landing_page: string | null;
  exit_page: string | null;
  pages_viewed: number;
  events_count: number;
  utm_source: string | null;
  channel_group: string | null;
  device_type: string | null;
  country: string | null;
  is_bounce: boolean | null;
  user_id: string | null;
}

export interface SessionListResult {
  rows: SessionRow[];
  total: number;
}

export type SessionSortKey =
  | 'started'
  | 'dur'
  | 'pages'
  | 'events'
  | 'src'
  | 'device'
  | 'country';

const SORT_COLUMN: Record<SessionSortKey, string> = {
  started: 'started_at',
  dur: 'duration_seconds',
  pages: 'pages_viewed',
  events: 'events_count',
  src: 'utm_source',
  device: 'device_type',
  country: 'country',
};

export function useSessionList(
  page = 1,
  pageSize = 50,
  sortBy: SessionSortKey = 'started',
  sortDir: 'asc' | 'desc' = 'desc',
  opts?: { channelGroup?: string; outcome?: Outcome }
) {
  const { filters, toRange } = useAnalyticsFilters();
  const range = toRange();
  const from = (page - 1) * pageSize;
  const to = from + pageSize - 1;
  const orderColumn = SORT_COLUMN[sortBy];
  const channelGroup = opts?.channelGroup ?? '';
  const outcome = opts?.outcome ?? '';

  return useQuery({
    queryKey: [
      'admin-analytics', 'session-list',
      range.startISO, range.endISO,
      filters.includeBots, filters.device,
      page, pageSize, sortBy, sortDir,
      channelGroup, outcome,
    ],
    staleTime: 60_000,
    queryFn: async (): Promise<SessionListResult> => {
      let query = supabase
        .from('analytics_session')
        .select(
          'session_id, visitor_id, started_at, duration_seconds, landing_page, exit_page, pages_viewed, events_count, utm_source, channel_group, device_type, country, is_bounce, user_id',
          { count: 'exact' }
        )
        .gte('started_at', range.startISO)
        .lte('started_at', range.endISO);

      if (!filters.includeBots) query = query.eq('is_bot', false);
      if (filters.device !== 'all') query = query.eq('device_type', filters.device);
      if (channelGroup) query = query.eq('channel_group', channelGroup);

      const { data, count, error } = await query
        .order(orderColumn, { ascending: sortDir === 'asc', nullsFirst: false })
        .range(from, to);
      if (error) throw error;

      const raws = (data as RawRow[] | null) ?? [];
      const total = count ?? 0;

      // Guard rail: skip joins when listing is large.
      if (raws.length === 0 || pageSize > PAGINATION_LIMIT_SKIP_JOIN) {
        const rows = raws.map(toBaseRow);
        const filtered = applyOutcomeFilter(rows, outcome);
        return { rows: filtered, total };
      }

      const sessionIds = raws.map(r => r.session_id);
      const visitorIds = [...new Set(raws.map(r => r.visitor_id))];

      // Events: page_view (for journey) + sale/cart_add (for outcome flags)
      const { data: evRows, error: evErr } = await supabase
        .from('analytics_events')
        .select('session_id, event_type, page_path, created_at')
        .in('session_id', sessionIds)
        .order('created_at', { ascending: true });
      if (evErr) throw evErr;

      const journeyBy = new Map<string, string[]>();
      const saleBy = new Set<string>();
      const cartBy = new Set<string>();
      for (const e of (evRows as Array<{ session_id: string; event_type: string; page_path: string | null }> | null) ?? []) {
        if (e.event_type === 'sale') saleBy.add(e.session_id);
        if (e.event_type === 'cart_add') cartBy.add(e.session_id);
        if (e.event_type === 'page_view' && e.page_path) {
          const arr = journeyBy.get(e.session_id) ?? [];
          if (arr[arr.length - 1] !== e.page_path && arr.length < JOURNEY_MAX) arr.push(e.page_path);
          journeyBy.set(e.session_id, arr);
        }
      }

      // Identity from view
      const { data: idRows, error: idErr } = await supabase
        .from('v_visitor_with_user')
        .select('visitor_id, user_id, user_email, user_name')
        .in('visitor_id', visitorIds);
      if (idErr) throw idErr;
      const identityBy = new Map<string, { userId: string | null; userEmail: string | null; userName: string | null }>();
      for (const r of (idRows as Array<{ visitor_id: string; user_id: string | null; user_email: string | null; user_name: string | null }> | null) ?? []) {
        identityBy.set(r.visitor_id, { userId: r.user_id, userEmail: r.user_email, userName: r.user_name });
      }

      const rows: SessionRow[] = raws.map(r => {
        const id = identityBy.get(r.visitor_id);
        return {
          ...toBaseRow(r),
          pageJourney: journeyBy.get(r.session_id) ?? [],
          hasSale: saleBy.has(r.session_id),
          hasCartAdd: cartBy.has(r.session_id),
          userId: id?.userId ?? r.user_id ?? null,
          userEmail: id?.userEmail ?? null,
          userName: id?.userName ?? null,
        };
      });

      return { rows: applyOutcomeFilter(rows, outcome), total };
    },
  });
}

function toBaseRow(r: RawRow): SessionRow {
  return {
    sessionId: r.session_id,
    visitorId: r.visitor_id,
    startedAt: r.started_at,
    durationSeconds: r.duration_seconds,
    landingPage: r.landing_page,
    exitPage: r.exit_page,
    pagesViewed: r.pages_viewed,
    eventsCount: r.events_count,
    utmSource: r.utm_source,
    channelGroup: r.channel_group,
    deviceType: r.device_type,
    country: r.country,
    isBounce: r.is_bounce,
    userId: r.user_id ?? null,
    userEmail: null,
    userName: null,
    pageJourney: [],
    hasSale: false,
    hasCartAdd: false,
  };
}

function applyOutcomeFilter(rows: SessionRow[], outcome: string): SessionRow[] {
  if (!outcome) return rows;
  return rows.filter(r => deriveOutcome({
    pagesViewed: r.pagesViewed,
    durationSeconds: r.durationSeconds,
    isBounce: r.isBounce,
    hasSale: r.hasSale,
    hasCartAdd: r.hasCartAdd,
  }) === outcome);
}
