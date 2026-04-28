import { useQuery } from '@tanstack/react-query';
import { supabase } from '@lib/supabase';
import type { FunnelStep } from '@components/admin/analytics';
import { useAnalyticsFilters } from './useAnalyticsFilters';

const DEFAULT_STEPS: string[] = ['page_view', 'product_view', 'cart_add', 'checkout_start', 'sale'];

interface RpcRow {
  step_index: number;
  event_type: string;
  unique_sessions_reached: number;
  conversion_from_previous: number;
}

export function useFunnel(steps: string[] = DEFAULT_STEPS) {
  const { toRange } = useAnalyticsFilters();
  const range = toRange();

  return useQuery({
    queryKey: ['admin-analytics', 'funnel', range.startISO, range.endISO, steps.join(',')],
    staleTime: 60_000,
    queryFn: async (): Promise<FunnelStep[]> => {
      const { data, error } = await supabase.rpc('get_funnel', {
        p_steps: steps,
        p_start: range.startISO,
        p_end: range.endISO,
      });
      if (error) throw error;
      return ((data as RpcRow[]) ?? []).map(r => ({
        stepIndex: Number(r.step_index),
        eventType: r.event_type,
        uniqueSessionsReached: Number(r.unique_sessions_reached),
        conversionFromPrevious: Number(r.conversion_from_previous),
      }));
    },
  });
}
