import { useQuery } from '@tanstack/react-query';
import { supabase } from '@lib/supabase';

export interface RealtimeBucket {
  hourBucket: string;
  sessionsTotal: number;
  sessionsHuman: number;
  uniqueVisitors: number;
  pageViews: number;
  eventsTotal: number;
}

interface RpcRow {
  hour_bucket: string;
  sessions_total: number;
  sessions_human: number;
  unique_visitors: number;
  page_views: number;
  events_total: number;
}

export function useRealtime() {
  return useQuery({
    queryKey: ['admin-analytics', 'realtime-24h'],
    refetchInterval: 30_000,
    staleTime: 25_000,
    queryFn: async (): Promise<RealtimeBucket[]> => {
      const { data, error } = await supabase.rpc('get_realtime_24h');
      if (error) throw error;
      return ((data as RpcRow[]) ?? []).map(r => ({
        hourBucket: r.hour_bucket,
        sessionsTotal: Number(r.sessions_total),
        sessionsHuman: Number(r.sessions_human),
        uniqueVisitors: Number(r.unique_visitors),
        pageViews: Number(r.page_views),
        eventsTotal: Number(r.events_total),
      }));
    },
  });
}
