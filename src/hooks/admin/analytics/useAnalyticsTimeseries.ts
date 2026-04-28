import { useQuery } from '@tanstack/react-query';
import { supabase } from '@lib/supabase';
import type { TimelinePoint } from '@components/admin/analytics';
import { useAnalyticsFilters } from './useAnalyticsFilters';

export function useAnalyticsTimeseries() {
  const { filters, toRange } = useAnalyticsFilters();
  const range = toRange();
  const startDate = range.startISO.slice(0, 10);
  const endDate = range.endISO.slice(0, 10);

  return useQuery({
    queryKey: ['admin-analytics', 'timeseries', startDate, endDate, filters.includeBots],
    staleTime: 60_000,
    queryFn: async (): Promise<TimelinePoint[]> => {
      const { data, error } = await supabase
        .from('analytics_marketplace_daily')
        .select('date, sessions_total, sessions_human, unique_visitors_daily')
        .gte('date', startDate)
        .lte('date', endDate)
        .order('date', { ascending: true });
      if (error) throw error;
      return ((data as Array<{ date: string; sessions_total: number; sessions_human: number; unique_visitors_daily: number }>) ?? []).map(r => ({
        date: r.date,
        sessions: filters.includeBots ? r.sessions_total : r.sessions_human,
        uniqueVisitors: r.unique_visitors_daily,
      }));
    },
  });
}
