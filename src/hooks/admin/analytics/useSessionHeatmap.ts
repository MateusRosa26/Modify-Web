import { useQuery } from '@tanstack/react-query';
import { supabase } from '@lib/supabase';
import type { HeatmapBucket } from '@components/admin/analytics';
import { useAnalyticsFilters } from './useAnalyticsFilters';

interface SessionRow {
  started_at: string;
  is_bot: boolean;
}

/**
 * Aggregates session start times into a 7-day-of-week × 24-hour grid.
 * Reads analytics_session directly (capped at 5000 rows in window) and bins
 * client-side so we don't need a server-side rollup just for this view.
 */
export function useSessionHeatmap() {
  const { filters, toRange } = useAnalyticsFilters();
  const range = toRange();

  return useQuery({
    queryKey: ['admin-analytics', 'heatmap', range.startISO, range.endISO, filters.includeBots, filters.device],
    staleTime: 60_000,
    queryFn: async (): Promise<HeatmapBucket[]> => {
      let query = supabase
        .from('analytics_session')
        .select('started_at, is_bot')
        .gte('started_at', range.startISO)
        .lt('started_at', range.endISO)
        .limit(5000);

      if (!filters.includeBots) query = query.eq('is_bot', false);
      if (filters.device !== 'all') query = query.eq('device_type', filters.device);

      const { data, error } = await query;
      if (error) throw error;

      const counts = new Map<string, number>();
      for (const r of (data as SessionRow[]) ?? []) {
        const d = new Date(r.started_at);
        const key = `${d.getDay()}-${d.getHours()}`;
        counts.set(key, (counts.get(key) ?? 0) + 1);
      }
      const out: HeatmapBucket[] = [];
      for (const [key, count] of counts) {
        const [dow, hour] = key.split('-').map(Number);
        out.push({ dow, hour, count });
      }
      return out;
    },
  });
}
