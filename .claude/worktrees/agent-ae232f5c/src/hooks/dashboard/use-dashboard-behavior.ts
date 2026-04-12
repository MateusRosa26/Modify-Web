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
  const { sellerProfileId } = useSellerId();

  return useQuery({
    queryKey: ['dashboard-behavior', sellerProfileId, period],
    queryFn: async (): Promise<DashboardBehavior> => {
      if (!sellerProfileId) throw new Error('No seller profile');

      const { startDate, endDate } = getDateRange(period);
      const start = startDate.toISOString().split('T')[0];
      const end = endDate.toISOString().split('T')[0];

      const { data, error } = await supabase
        .from('analytics_daily_metrics')
        .select('date, sessions_total, sessions_new, sessions_returning, device_mobile, device_desktop, device_tablet, store_views, product_views')
        .eq('seller_id', sellerProfileId)
        .gte('date', start)
        .lte('date', end);

      if (error) throw error;

      const rows = data || [];

      // ─── Peak Days ───────────────────────────────────────────────
      // Group by day-of-week (Sun=0 .. Sat=6), sum sessions_total (fallback to store_views + product_views)
      const dayCounts: number[] = [0, 0, 0, 0, 0, 0, 0]; // Sun-Sat

      rows.forEach((row) => {
        const d = new Date(row.date + 'T00:00:00');
        const dayOfWeek = d.getDay();
        const sessionVal = row.sessions_total || 0;
        const fallbackVal = (row.store_views || 0) + (row.product_views || 0);
        dayCounts[dayOfWeek] += sessionVal > 0 ? sessionVal : fallbackVal;
      });

      // Reorder to Mon-Sun (shift Sunday to end)
      const reordered = [...dayCounts.slice(1), dayCounts[0]];
      const reorderedNames = [...DAY_NAMES.slice(1), DAY_NAMES[0]];

      const peakDays: PeakDay[] = reorderedNames.map((day, i) => ({
        day,
        dayIndex: i,
        count: reordered[i],
      }));

      // ─── Device Data ─────────────────────────────────────────────
      let mobile = 0;
      let desktop = 0;
      let tablet = 0;

      rows.forEach((row) => {
        mobile += row.device_mobile || 0;
        desktop += row.device_desktop || 0;
        tablet += row.device_tablet || 0;
      });

      const totalDevices = mobile + desktop + tablet;
      const hasDeviceData = totalDevices > 0;
      const deviceData = hasDeviceData
        ? {
            mobile: (mobile / totalDevices) * 100,
            desktop: (desktop / totalDevices) * 100,
            tablet: (tablet / totalDevices) * 100,
          }
        : { mobile: 0, desktop: 0, tablet: 0 };

      // ─── Traffic Data (deferred — not available in daily_metrics) ─
      const hasTrafficData = false;
      const trafficData: { source: string; percentage: number }[] = [];

      // ─── Visitor Data ────────────────────────────────────────────
      let sessionsNew = 0;
      let sessionsReturning = 0;

      rows.forEach((row) => {
        sessionsNew += row.sessions_new || 0;
        sessionsReturning += row.sessions_returning || 0;
      });

      const totalVisitors = sessionsNew + sessionsReturning;
      const hasVisitorData = totalVisitors > 0;
      const visitorData = {
        newVisitors: sessionsNew,
        returning: sessionsReturning,
        newPct: totalVisitors > 0 ? (sessionsNew / totalVisitors) * 100 : 0,
        returningPct: totalVisitors > 0 ? (sessionsReturning / totalVisitors) * 100 : 0,
      };

      return { peakDays, hasDeviceData, deviceData, hasTrafficData, trafficData, hasVisitorData, visitorData };
    },
    enabled: enabled && !!sellerProfileId,
    staleTime: 15 * 60 * 1000,
  });
}
