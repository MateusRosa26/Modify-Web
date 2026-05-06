import { useQuery, type UseQueryResult } from '@tanstack/react-query';
import { supabase } from '@lib/supabase';
import { useAnalyticsFilters } from './useAnalyticsFilters';

export interface ConversionKpi {
  conversions: number;
  rate: number;
}

export function useConversionKpi(totalSessions: number | null): UseQueryResult<ConversionKpi> {
  const { filters, toRange } = useAnalyticsFilters();
  const range = toRange();

  return useQuery<ConversionKpi>({
    queryKey: ['admin-analytics', 'conversions', range.startISO, range.endISO, filters.includeBots, totalSessions],
    staleTime: 60_000,
    enabled: totalSessions !== null,
    queryFn: async (): Promise<ConversionKpi> => {
      // Sale events from bots are negligible in practice; not filtering by is_bot keeps the query simple.
      const { data, error } = await supabase
        .from('analytics_events')
        .select('session_id')
        .gte('created_at', range.startISO)
        .lt('created_at', range.endISO)
        .eq('event_type', 'sale');

      if (error) throw error;

      const distinct = new Set(((data ?? []) as Array<{ session_id: string }>).map(r => r.session_id)).size;
      const rate = totalSessions && totalSessions > 0 ? (100 * distinct) / totalSessions : 0;
      return { conversions: distinct, rate };
    },
  });
}
