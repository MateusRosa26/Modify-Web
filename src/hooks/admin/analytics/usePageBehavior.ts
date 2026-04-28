import { useQuery } from '@tanstack/react-query';
import { supabase } from '@lib/supabase';
import { useAnalyticsFilters } from './useAnalyticsFilters';

export interface TopPage {
  pagePath: string;
  views: number;
  uniqueSessions: number;
}

interface ViewsAgg {
  page_path: string | null;
  views: number;
  unique_sessions: number;
}

export function usePageBehavior(limit = 10) {
  const { toRange, filters } = useAnalyticsFilters();
  const range = toRange();

  return useQuery({
    queryKey: ['admin-analytics', 'page-behavior', range.startISO, range.endISO, filters.includeBots, limit],
    staleTime: 60_000,
    queryFn: async (): Promise<TopPage[]> => {
      const query = supabase
        .from('analytics_events')
        .select('page_path, session_id', { count: undefined })
        .eq('event_type', 'page_view')
        .gte('created_at', range.startISO)
        .lte('created_at', range.endISO);
      if (!filters.includeBots) query.eq('is_bot', false);

      const { data, error } = await query.limit(50000);
      if (error) throw error;

      const acc = new Map<string, { views: number; sessions: Set<string> }>();
      for (const row of (data as Array<{ page_path: string | null; session_id: string | null }>) ?? []) {
        const path = row.page_path ?? '(unknown)';
        const entry = acc.get(path) ?? { views: 0, sessions: new Set() };
        entry.views += 1;
        if (row.session_id) entry.sessions.add(row.session_id);
        acc.set(path, entry);
      }
      const list: ViewsAgg[] = [...acc.entries()].map(([page_path, v]) => ({
        page_path,
        views: v.views,
        unique_sessions: v.sessions.size,
      }));
      list.sort((a, b) => b.views - a.views);

      return list.slice(0, limit).map(r => ({
        pagePath: r.page_path ?? '(unknown)',
        views: r.views,
        uniqueSessions: r.unique_sessions,
      }));
    },
  });
}
