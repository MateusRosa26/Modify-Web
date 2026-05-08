import { useQuery, type UseQueryResult } from '@tanstack/react-query';
import { supabase } from '@lib/supabase';
import { useAnalyticsFilters } from './useAnalyticsFilters';
import type { ChannelGroup } from './types';

export interface AcquisitionSource {
  source: string;
  count: number;
}

export interface AcquisitionChannelRow {
  channel: ChannelGroup;
  count: number;
  sources: AcquisitionSource[];
}

interface SessionRow {
  channel_group: string | null;
  utm_source: string | null;
  is_bot: boolean;
  device_type: string | null;
}

const MAX_SOURCES_PER_CHANNEL = 5;
const CHANNELS: ChannelGroup[] = ['Direct', 'Organic', 'Social', 'Paid', 'Referral', 'Email'];

function classifyChannel(c: string | null): ChannelGroup {
  if (c && (CHANNELS as readonly string[]).includes(c)) return c as ChannelGroup;
  return 'Direct';
}

export function useAcquisitionByChannel(): UseQueryResult<AcquisitionChannelRow[]> {
  const { filters, toRange } = useAnalyticsFilters();
  const range = toRange();

  return useQuery({
    queryKey: ['admin-analytics', 'acquisition-by-channel', range.startISO, range.endISO, filters.includeBots, filters.device],
    staleTime: 60_000,
    queryFn: async (): Promise<AcquisitionChannelRow[]> => {
      const { data, error } = await supabase
        .from('analytics_session')
        .select('channel_group, utm_source, is_bot, device_type')
        .gte('started_at', range.startISO)
        .lt('started_at', range.endISO);
      if (error) throw error;

      const rows = (data as SessionRow[] | null) ?? [];
      const byChannel = new Map<ChannelGroup, Map<string, number>>();

      for (const r of rows) {
        if (!filters.includeBots && r.is_bot) continue;
        if (filters.device !== 'all' && r.device_type !== filters.device) continue;
        const channel = classifyChannel(r.channel_group);
        const source = r.utm_source && r.utm_source.trim() !== '' ? r.utm_source : '(direct)';
        let inner = byChannel.get(channel);
        if (!inner) {
          inner = new Map<string, number>();
          byChannel.set(channel, inner);
        }
        inner.set(source, (inner.get(source) ?? 0) + 1);
      }

      const result: AcquisitionChannelRow[] = [];
      for (const [channel, sources] of byChannel) {
        const sortedSources = [...sources.entries()]
          .map(([source, count]) => ({ source, count }))
          .sort((a, b) => b.count - a.count)
          .slice(0, MAX_SOURCES_PER_CHANNEL);
        const total = [...sources.values()].reduce((a, b) => a + b, 0);
        result.push({ channel, count: total, sources: sortedSources });
      }
      return result.sort((a, b) => b.count - a.count);
    },
  });
}
