import { useQuery } from '@tanstack/react-query';
import { supabase } from '@lib/supabase';
import { useSellerId } from './use-seller-id';
import {
  type DashboardPeriod,
  getDateRange,
} from './constants';

export interface PeakDay {
  day: string;
  dayIndex: number;
  count: number;
}

export interface DashboardBehavior {
  peakDays: PeakDay[];
  hasDeviceData: boolean;
  deviceData: { mobile: number; desktop: number; tablet: number };
  hasTrafficData: boolean;
  trafficData: { source: string; percentage: number }[];
  hasVisitorData: boolean;
  visitorData: { newVisitors: number; returning: number; newPct: number; returningPct: number };
}

const DAY_NAMES = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'];

export function useDashboardBehavior(period: DashboardPeriod, enabled = true) {
  const { sellerId } = useSellerId();

  return useQuery({
    queryKey: ['dashboard-behavior', sellerId, period],
    queryFn: async (): Promise<DashboardBehavior> => {
      if (!sellerId) throw new Error('No seller');

      const { startDate, endDate } = getDateRange(period);
      const start = startDate.toISOString();
      const end = endDate.toISOString();

      // Fetch events for day-of-week aggregation
      const { data: events, error } = await supabase
        .from('analytics_events')
        .select('created_at, event_data')
        .eq('seller_id', sellerId)
        .in('event_type', ['store_view', 'product_view'])
        .gte('created_at', start)
        .lte('created_at', end);

      if (error) throw error;

      // Aggregate by day of week (client-side)
      const dayCounts: number[] = [0, 0, 0, 0, 0, 0, 0]; // Sun-Sat
      const deviceCounts = { mobile: 0, desktop: 0, tablet: 0 };
      let hasDeviceData = false;
      const trafficCounts: Record<string, number> = {};
      let hasTrafficData = false;
      let hasVisitorData = false;
      let newVisitorCount = 0;
      let returningVisitorCount = 0;
      const countedSessions = new Set<string>();

      (events || []).forEach((event) => {
        const d = new Date(event.created_at);
        dayCounts[d.getDay()]++;

        const eventData = event.event_data as Record<string, unknown> | null;
        if (eventData?.device_type) {
          hasDeviceData = true;
          const dt = eventData.device_type as string;
          if (dt === 'mobile') deviceCounts.mobile++;
          else if (dt === 'tablet') deviceCounts.tablet++;
          else deviceCounts.desktop++;
        }

        const source = eventData?.utm_source || eventData?.referrer;
        if (source) {
          hasTrafficData = true;
          const normalized = String(source).toLowerCase();
          trafficCounts[normalized] = (trafficCounts[normalized] || 0) + 1;
        }

        // Count unique sessions as new or returning
        const sessionId = eventData?.session_id as string | undefined;
        const isFirst = eventData?.is_first_visit as boolean | undefined;
        if (sessionId && isFirst !== undefined && !countedSessions.has(sessionId)) {
          countedSessions.add(sessionId);
          hasVisitorData = true;
          if (isFirst) newVisitorCount++;
          else returningVisitorCount++;
        }
      });

      // Reorder to Mon-Sun (shift Sunday to end)
      const reordered = [...dayCounts.slice(1), dayCounts[0]];
      const reorderedNames = [...DAY_NAMES.slice(1), DAY_NAMES[0]];

      const peakDays: PeakDay[] = reorderedNames.map((day, i) => ({
        day,
        dayIndex: i,
        count: reordered[i],
      }));

      // Device percentages
      const totalDevices = deviceCounts.mobile + deviceCounts.desktop + deviceCounts.tablet;
      const deviceData = totalDevices > 0
        ? {
            mobile: (deviceCounts.mobile / totalDevices) * 100,
            desktop: (deviceCounts.desktop / totalDevices) * 100,
            tablet: (deviceCounts.tablet / totalDevices) * 100,
          }
        : { mobile: 0, desktop: 0, tablet: 0 };

      // Traffic sources
      const totalTraffic = Object.values(trafficCounts).reduce((a, b) => a + b, 0);
      const trafficData = Object.entries(trafficCounts)
        .sort(([, a], [, b]) => b - a)
        .slice(0, 5)
        .map(([source, count]) => ({
          source: source.charAt(0).toUpperCase() + source.slice(1),
          percentage: totalTraffic > 0 ? (count / totalTraffic) * 100 : 0,
        }));

      const totalVisitors = newVisitorCount + returningVisitorCount;
      const visitorData = {
        newVisitors: newVisitorCount,
        returning: returningVisitorCount,
        newPct: totalVisitors > 0 ? (newVisitorCount / totalVisitors) * 100 : 0,
        returningPct: totalVisitors > 0 ? (returningVisitorCount / totalVisitors) * 100 : 0,
      };

      return { peakDays, hasDeviceData, deviceData, hasTrafficData, trafficData, hasVisitorData, visitorData };
    },
    enabled: enabled && !!sellerId,
    staleTime: 15 * 60 * 1000,
  });
}
