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
  lastRegion: string | null;
  lastCity: string | null;
  lastDeviceType: string | null;
  lastChannelGroup: string | null;
  userId: string | null;
  userEmail: string | null;
  userName: string | null;
  userRole: string | null;
  userAvatar: string | null;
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
  last_region: string | null;
  last_city: string | null;
  last_device_type: string | null;
  last_channel_group: string | null;
  user_id: string | null;
  user_email: string | null;
  user_name: string | null;
  user_role: string | null;
  user_avatar: string | null;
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
  sortDir: 'asc' | 'desc' = 'desc',
  opts?: { onlyLoggedIn?: boolean; emailQuery?: string; channelGroup?: string }
) {
  const { filters, toRange } = useAnalyticsFilters();
  const range = toRange();
  const from = (page - 1) * pageSize;
  const to = from + pageSize - 1;
  const orderColumn = SORT_COLUMN[sortBy];

  const onlyLoggedIn = opts?.onlyLoggedIn === true;
  const emailQuery = opts?.emailQuery?.trim() ?? '';
  const channelGroup = opts?.channelGroup ?? '';

  return useQuery({
    queryKey: [
      'admin-analytics', 'visitor-list',
      range.startISO, range.endISO,
      filters.includeBots, filters.device,
      page, pageSize,
      sortBy, sortDir,
      onlyLoggedIn, emailQuery, channelGroup,
    ],
    staleTime: 60_000,
    queryFn: async (): Promise<VisitorListResult> => {
      let query = supabase
        .from('v_visitor_with_user')
        .select(
          'visitor_id, first_seen_at, last_seen_at, total_sessions, total_events, first_utm_source, last_utm_source, last_country, last_region, last_city, last_device_type, user_id, user_email, user_name, user_role, user_avatar, last_channel_group',
          { count: 'exact' }
        )
        .gte('last_seen_at', range.startISO)
        .lte('last_seen_at', range.endISO);

      if (!filters.includeBots) query = query.eq('is_bot', false);
      if (filters.device !== 'all') query = query.eq('last_device_type', filters.device);

      if (onlyLoggedIn) query = query.not('user_id', 'is', null);
      if (emailQuery) {
        const escaped = emailQuery.replace(/%/g, '\\%').replace(/_/g, '\\_');
        query = query.ilike('user_email', `%${escaped}%`);
      }
      if (channelGroup) query = query.eq('last_channel_group', channelGroup);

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
        lastRegion: r.last_region,
        lastCity: r.last_city,
        lastDeviceType: r.last_device_type,
        lastChannelGroup: r.last_channel_group,
        userId: r.user_id,
        userEmail: r.user_email,
        userName: r.user_name,
        userRole: r.user_role,
        userAvatar: r.user_avatar,
      }));

      return { rows, total: count ?? 0 };
    },
  });
}
