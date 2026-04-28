import { useQuery } from '@tanstack/react-query';
import { supabase } from '@lib/supabase';
import { useAnalyticsFilters } from './useAnalyticsFilters';

export interface AcquisitionRow {
  source: string;
  medium: string;
  campaign: string;
  sessions: number;
  uniqueVisitors: number;
  bounceRate: number;
  avgDurationSeconds: number;
  conversions: number;
  revenue: number;
  cvr: number;
}

interface RpcRow {
  source: string;
  medium: string;
  campaign: string;
  sessions: number;
  unique_visitors: number;
  bounce_rate: number;
  avg_duration_seconds: number;
  conversions: number;
  revenue: number;
  cvr: number;
}

export function useAcquisitionBreakdown() {
  const { filters, toRange } = useAnalyticsFilters();
  const range = toRange();

  return useQuery({
    queryKey: ['admin-analytics', 'acquisition', range.startISO, range.endISO, filters.attribution],
    staleTime: 60_000,
    queryFn: async (): Promise<AcquisitionRow[]> => {
      const { data, error } = await supabase.rpc('get_acquisition_tree', {
        p_attribution: filters.attribution,
        p_start: range.startISO,
        p_end: range.endISO,
      });
      if (error) throw error;
      return ((data as RpcRow[]) ?? []).map(r => ({
        source: r.source,
        medium: r.medium,
        campaign: r.campaign,
        sessions: Number(r.sessions),
        uniqueVisitors: Number(r.unique_visitors),
        bounceRate: Number(r.bounce_rate),
        avgDurationSeconds: Number(r.avg_duration_seconds),
        conversions: Number(r.conversions),
        revenue: Number(r.revenue),
        cvr: Number(r.cvr),
      }));
    },
  });
}
