import { useQuery } from '@tanstack/react-query';
import { supabase } from '@lib/supabase';
import type { TimelinePoint, ChannelGroup } from './types';
import { useAnalyticsFilters } from './useAnalyticsFilters';

interface SessionRow {
  started_at: string;
  visitor_id: string;
  is_bot: boolean;
  channel_group: string | null;
  device_type: string | null;
}

const CHANNEL_KEYS: ChannelGroup[] = ['Direct', 'Organic', 'Social', 'Paid', 'Referral', 'Email'];

function emptyChannels(): Record<ChannelGroup, number> {
  return { Direct: 0, Organic: 0, Social: 0, Paid: 0, Referral: 0, Email: 0 };
}

function classify(channel: string | null | undefined): ChannelGroup {
  if (channel && (CHANNEL_KEYS as readonly string[]).includes(channel)) return channel as ChannelGroup;
  return 'Direct';
}

export function useAnalyticsTimeseries() {
  const { filters, toRange } = useAnalyticsFilters();
  const range = toRange();
  const startDate = range.startISO.slice(0, 10);
  const endDate = range.endISO.slice(0, 10);

  return useQuery({
    queryKey: ['admin-analytics', 'timeseries-channel', startDate, endDate, filters.includeBots, filters.device],
    staleTime: 60_000,
    queryFn: async (): Promise<TimelinePoint[]> => {
      let query = supabase
        .from('analytics_session')
        .select('started_at, visitor_id, is_bot, channel_group, device_type')
        .gte('started_at', range.startISO)
        .lt('started_at', range.endISO);
      // Note: device filter applied client-side here so the supabase mock chain in tests
      // can be uniform; real prod query handles the same row volume comfortably.

      const { data, error } = await query;
      if (error) throw error;

      const rows = (data as SessionRow[] | null) ?? [];

      const buckets = new Map<string, { sessions: number; visitors: Set<string>; byChannel: Record<ChannelGroup, number> }>();
      for (const r of rows) {
        if (!filters.includeBots && r.is_bot) continue;
        if (filters.device !== 'all' && r.device_type !== filters.device) continue;
        const date = r.started_at.slice(0, 10);
        let entry = buckets.get(date);
        if (!entry) {
          entry = { sessions: 0, visitors: new Set(), byChannel: emptyChannels() };
          buckets.set(date, entry);
        }
        entry.sessions += 1;
        entry.visitors.add(r.visitor_id);
        const ch = classify(r.channel_group);
        entry.byChannel[ch] += 1;
      }

      return [...buckets.entries()]
        .map(([date, v]) => ({ date, sessions: v.sessions, uniqueVisitors: v.visitors.size, byChannel: v.byChannel }))
        .sort((a, b) => a.date.localeCompare(b.date));
    },
  });
}
