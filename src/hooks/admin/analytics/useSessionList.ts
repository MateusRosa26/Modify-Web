import { useQuery } from '@tanstack/react-query';
import { supabase } from '@lib/supabase';
import { useAnalyticsFilters } from './useAnalyticsFilters';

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
  deviceType: string | null;
  country: string | null;
  isBounce: boolean | null;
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
  device_type: string | null;
  country: string | null;
  is_bounce: boolean | null;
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
  sortDir: 'asc' | 'desc' = 'desc'
) {
  const { filters, toRange } = useAnalyticsFilters();
  const range = toRange();
  const from = (page - 1) * pageSize;
  const to = from + pageSize - 1;
  const orderColumn = SORT_COLUMN[sortBy];

  return useQuery({
    queryKey: [
      'admin-analytics', 'session-list',
      range.startISO, range.endISO,
      filters.includeBots, filters.device,
      page, pageSize,
      sortBy, sortDir,
    ],
    staleTime: 60_000,
    queryFn: async (): Promise<SessionListResult> => {
      let query = supabase
        .from('analytics_session')
        .select(
          'session_id, visitor_id, started_at, duration_seconds, landing_page, exit_page, pages_viewed, events_count, utm_source, device_type, country, is_bounce',
          { count: 'exact' }
        )
        .gte('started_at', range.startISO)
        .lte('started_at', range.endISO);

      if (!filters.includeBots) {
        query = query.eq('is_bot', false);
      }
      if (filters.device !== 'all') {
        query = query.eq('device_type', filters.device);
      }

      const { data, count, error } = await query
        .order(orderColumn, { ascending: sortDir === 'asc', nullsFirst: false })
        .range(from, to);

      if (error) throw error;

      const rows: SessionRow[] = ((data as RawRow[]) ?? []).map(r => ({
        sessionId: r.session_id,
        visitorId: r.visitor_id,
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
      }));

      return { rows, total: count ?? 0 };
    },
  });
}
