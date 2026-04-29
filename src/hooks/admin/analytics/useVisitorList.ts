import { useQuery } from '@tanstack/react-query';
import { supabase } from '@lib/supabase';
import { useAnalyticsFilters } from './useAnalyticsFilters';

export interface VisitorRow {
  visitorId: string;
  firstSeenAt: string;
  lastSeenAt: string;
  totalSessions: number;
  totalEvents: number;
  firstUtmSource: string | null;
  lastUtmSource: string | null;
  lastCountry: string | null;
  lastDeviceType: string | null;
  userId: string | null;
}

interface RawRow {
  visitor_id: string;
  first_seen_at: string;
  last_seen_at: string;
  total_sessions: number;
  total_events: number;
  first_utm_source: string | null;
  last_utm_source: string | null;
  last_country: string | null;
  last_device_type: string | null;
  user_id: string | null;
}

export interface VisitorListResult {
  rows: VisitorRow[];
  total: number;
}

export type VisitorSortKey =
  | 'first'
  | 'last'
  | 'sessions'
  | 'events'
  | 'firstSrc'
  | 'lastSrc'
  | 'country';

const SORT_COLUMN: Record<VisitorSortKey, string> = {
  first: 'first_seen_at',
  last: 'last_seen_at',
  sessions: 'total_sessions',
  events: 'total_events',
  firstSrc: 'first_utm_source',
  lastSrc: 'last_utm_source',
  country: 'last_country',
};

export function useVisitorList(
  page = 1,
  pageSize = 50,
  sortBy: VisitorSortKey = 'last',
  sortDir: 'asc' | 'desc' = 'desc'
) {
  const { filters, toRange } = useAnalyticsFilters();
  const range = toRange();
  const from = (page - 1) * pageSize;
  const to = from + pageSize - 1;
  const orderColumn = SORT_COLUMN[sortBy];

  return useQuery({
    queryKey: [
      'admin-analytics', 'visitor-list',
      range.startISO, range.endISO,
      filters.includeBots, filters.device,
      page, pageSize,
      sortBy, sortDir,
    ],
    staleTime: 60_000,
    queryFn: async (): Promise<VisitorListResult> => {
      let query = supabase
        .from('visitor_profile')
        .select(
          'visitor_id, first_seen_at, last_seen_at, total_sessions, total_events, first_utm_source, last_utm_source, last_country, last_device_type, user_id',
          { count: 'exact' }
        )
        .gte('last_seen_at', range.startISO)
        .lte('last_seen_at', range.endISO);

      if (!filters.includeBots) query = query.eq('is_bot', false);
      if (filters.device !== 'all') query = query.eq('last_device_type', filters.device);

      const { data, count, error } = await query
        .order(orderColumn, { ascending: sortDir === 'asc', nullsFirst: false })
        .range(from, to);

      if (error) throw error;

      const rows: VisitorRow[] = ((data as RawRow[]) ?? []).map(r => ({
        visitorId: r.visitor_id,
        firstSeenAt: r.first_seen_at,
        lastSeenAt: r.last_seen_at,
        totalSessions: r.total_sessions,
        totalEvents: r.total_events,
        firstUtmSource: r.first_utm_source,
        lastUtmSource: r.last_utm_source,
        lastCountry: r.last_country,
        lastDeviceType: r.last_device_type,
        userId: r.user_id,
      }));

      return { rows, total: count ?? 0 };
    },
  });
}
