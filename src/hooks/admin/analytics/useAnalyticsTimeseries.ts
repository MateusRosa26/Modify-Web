import { useQuery } from '@tanstack/react-query';
import { supabase } from '@lib/supabase';
import type { TimelinePoint } from '@components/admin/analytics';
import { useAnalyticsFilters } from './useAnalyticsFilters';

interface RollupRow {
  date: string;
  sessions_total: number;
  sessions_human: number;
  unique_visitors_daily: number;
}

interface SessionRow {
  started_at: string;
  visitor_id: string;
  is_bot: boolean;
}

function aggregateFromSessions(rows: SessionRow[], includeBots: boolean): TimelinePoint[] {
  const buckets = new Map<string, { sessions: number; visitors: Set<string> }>();
  for (const r of rows) {
    if (!includeBots && r.is_bot) continue;
    const date = r.started_at.slice(0, 10);
    const entry = buckets.get(date) ?? { sessions: 0, visitors: new Set() };
    entry.sessions += 1;
    entry.visitors.add(r.visitor_id);
    buckets.set(date, entry);
  }
  return [...buckets.entries()]
    .map(([date, v]) => ({ date, sessions: v.sessions, uniqueVisitors: v.visitors.size }))
    .sort((a, b) => a.date.localeCompare(b.date));
}

export function useAnalyticsTimeseries() {
  const { filters, toRange } = useAnalyticsFilters();
  const range = toRange();
  const startDate = range.startISO.slice(0, 10);
  const endDate = range.endISO.slice(0, 10);
  const useRollup = filters.device === 'all';

  return useQuery({
    queryKey: ['admin-analytics', 'timeseries', startDate, endDate, filters.includeBots, filters.device],
    staleTime: 60_000,
    queryFn: async (): Promise<TimelinePoint[]> => {
      if (useRollup) {
        const { data, error } = await supabase
          .from('analytics_marketplace_daily')
          .select('date, sessions_total, sessions_human, unique_visitors_daily')
          .gte('date', startDate)
          .lte('date', endDate)
          .order('date', { ascending: true });
        if (error) throw error;
        return ((data as RollupRow[]) ?? []).map(r => ({
          date: r.date,
          sessions: filters.includeBots ? r.sessions_total : r.sessions_human,
          uniqueVisitors: r.unique_visitors_daily,
        }));
      }
      const { data, error } = await supabase
        .from('analytics_session')
        .select('started_at, visitor_id, is_bot')
        .gte('started_at', range.startISO)
        .lt('started_at', range.endISO)
        .eq('device_type', filters.device);
      if (error) throw error;
      return aggregateFromSessions((data as SessionRow[]) ?? [], filters.includeBots);
    },
  });
}
