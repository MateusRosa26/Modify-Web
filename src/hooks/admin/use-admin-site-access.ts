import { useQuery } from '@tanstack/react-query';
import { supabase } from '@lib/supabase';

export interface SiteAccessSummary {
  totalEvents: number;
  byEventType: { event_type: string; count: number }[];
  dateRange: { min: string; max: string } | null;
}

export interface SiteAccessEvent {
  id: string;
  event_type: string;
  seller_id: string | null;
  product_id: string | null;
  event_data: Record<string, unknown> | null;
  user_agent: string | null;
  ip_address: string | null;
  created_at: string;
  session_id: string | null;
}

const EVENTS_PAGE_SIZE = 50;

/**
 * Hook para o admin visualizar todos os acessos/eventos do site.
 * Requer usuário com user_type = 'ADMIN' (RLS permite SELECT apenas para admin).
 */
export function useAdminSiteAccess(page = 0) {
  const from = page * EVENTS_PAGE_SIZE;
  const to = from + EVENTS_PAGE_SIZE - 1;

  const summaryQuery = useQuery({
    queryKey: ['admin', 'site-access', 'summary'],
    queryFn: async (): Promise<SiteAccessSummary> => {
      const { count } = await supabase
        .from('analytics_events')
        .select('id', { count: 'exact', head: true });
      const totalEvents = count ?? 0;

      const { data: typesData } = await supabase
        .from('analytics_events')
        .select('event_type');

      const map = new Map<string, number>();
      (typesData ?? []).forEach((r: { event_type: string }) => {
        map.set(r.event_type, (map.get(r.event_type) ?? 0) + 1);
      });
      const byEventType = Array.from(map.entries())
        .map(([event_type, count]) => ({ event_type, count }))
        .sort((a, b) => b.count - a.count);

      let dateRange: { min: string; max: string } | null = null;
      if (totalEvents > 0) {
        const { data: minRow } = await supabase
          .from('analytics_events')
          .select('created_at')
          .order('created_at', { ascending: true })
          .limit(1)
          .maybeSingle();
        const { data: maxRow } = await supabase
          .from('analytics_events')
          .select('created_at')
          .order('created_at', { ascending: false })
          .limit(1)
          .maybeSingle();
        if (minRow?.created_at && maxRow?.created_at) {
          dateRange = { min: minRow.created_at, max: maxRow.created_at };
        }
      }

      return {
        totalEvents,
        byEventType,
        dateRange,
      };
    },
    staleTime: 60 * 1000,
  });

  const eventsQuery = useQuery({
    queryKey: ['admin', 'site-access', 'events', page],
    queryFn: async (): Promise<SiteAccessEvent[]> => {
      const { data, error } = await supabase
        .from('analytics_events')
        .select('id, event_type, seller_id, product_id, event_data, user_agent, ip_address, created_at, session_id')
        .order('created_at', { ascending: false })
        .range(from, to);

      if (error) throw error;
      return (data ?? []) as SiteAccessEvent[];
    },
    staleTime: 30 * 1000,
  });

  const accessLogsQuery = useQuery({
    queryKey: ['admin', 'site-access', 'access-logs'],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('access_logs')
        .select('id, user_id, session_id, ip_address, user_agent, action, resource_type, endpoint, method, status_code, created_at')
        .order('created_at', { ascending: false })
        .limit(100);

      if (error) throw error;
      return data ?? [];
    },
    staleTime: 60 * 1000,
  });

  return {
    summary: summaryQuery.data,
    summaryLoading: summaryQuery.isLoading,
    summaryError: summaryQuery.error,
    events: eventsQuery.data ?? [],
    eventsLoading: eventsQuery.isLoading,
    eventsError: eventsQuery.error,
    accessLogs: accessLogsQuery.data ?? [],
    accessLogsLoading: accessLogsQuery.isLoading,
    accessLogsError: accessLogsQuery.error,
    refetch: () => {
      summaryQuery.refetch();
      eventsQuery.refetch();
      accessLogsQuery.refetch();
    },
    pageSize: EVENTS_PAGE_SIZE,
    page,
  };
}
