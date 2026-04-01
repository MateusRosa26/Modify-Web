import { useQuery } from '@tanstack/react-query';
import { supabase } from '@lib/supabase';
import { useSellerId } from './use-seller-id';
import {
  type DashboardPeriod,
  type TimeSeriesPoint,
  SUCCESS_STATUSES,
  getDateRange,
  groupByDay,
  countByDay,
} from './constants';

export type ChartTab = 'revenue' | 'sales' | 'visits' | 'product_views' | 'cart_adds' | 'conversion';

export interface ChartData {
  currentSeries: TimeSeriesPoint[];
  previousSeries: TimeSeriesPoint[];
}

// Get ISO week start (Monday) for a date string
function getWeekStart(dateStr: string): string {
  const d = new Date(dateStr + 'T00:00:00');
  const day = d.getDay();
  const diff = d.getDate() - day + (day === 0 ? -6 : 1); // Monday
  d.setDate(diff);
  return d.toISOString().split('T')[0];
}

// Aggregate daily series into weekly series
function aggregateWeekly(daily: TimeSeriesPoint[]): TimeSeriesPoint[] {
  const map: Record<string, number> = {};
  daily.forEach((point) => {
    const week = getWeekStart(point.date);
    map[week] = (map[week] || 0) + point.value;
  });
  return Object.entries(map)
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([date, value]) => ({ date, value }));
}

async function fetchSeriesForTab(
  sellerProfileId: string,
  authUserId: string,
  tab: ChartTab,
  start: string,
  end: string
): Promise<TimeSeriesPoint[]> {
  // orders use sellerProfileId, analytics_events use authUserId
  if (tab === 'revenue') {
    const { data, error } = await supabase
      .from('orders')
      .select('total_amount, created_at')
      .eq('seller_id', sellerProfileId)
      .in('status', [...SUCCESS_STATUSES])
      .gte('created_at', start)
      .lte('created_at', end)
      .order('created_at', { ascending: true });
    if (error) throw error;
    return groupByDay((data || []).map((o) => ({ created_at: o.created_at, value: parseFloat(o.total_amount || '0') })));
  }

  if (tab === 'sales') {
    const { data, error } = await supabase
      .from('orders')
      .select('created_at')
      .eq('seller_id', sellerProfileId)
      .in('status', [...SUCCESS_STATUSES])
      .gte('created_at', start)
      .lte('created_at', end)
      .order('created_at', { ascending: true });
    if (error) throw error;
    return countByDay(data || []);
  }

  if (tab === 'visits') {
    const { data, error } = await supabase
      .from('analytics_events')
      .select('created_at')
      .eq('seller_id', authUserId)
      .in('event_type', ['store_view', 'product_view'])
      .gte('created_at', start)
      .lte('created_at', end)
      .order('created_at', { ascending: true });
    if (error) throw error;
    return countByDay(data || []);
  }

  if (tab === 'product_views') {
    const { data, error } = await supabase
      .from('analytics_events')
      .select('created_at')
      .eq('seller_id', authUserId)
      .eq('event_type', 'product_view')
      .gte('created_at', start)
      .lte('created_at', end)
      .order('created_at', { ascending: true });
    if (error) throw error;
    return countByDay(data || []);
  }

  if (tab === 'cart_adds') {
    const { data, error } = await supabase
      .from('analytics_events')
      .select('created_at')
      .eq('seller_id', authUserId)
      .eq('event_type', 'cart_add')
      .gte('created_at', start)
      .lte('created_at', end)
      .order('created_at', { ascending: true });
    if (error) throw error;
    return countByDay(data || []);
  }

  // conversion: derived from sales / visits per day
  const [ordersRes, eventsRes] = await Promise.all([
    supabase
      .from('orders')
      .select('created_at')
      .eq('seller_id', sellerProfileId)
      .in('status', [...SUCCESS_STATUSES])
      .gte('created_at', start)
      .lte('created_at', end),
    supabase
      .from('analytics_events')
      .select('created_at')
      .eq('seller_id', authUserId)
      .in('event_type', ['store_view', 'product_view'])
      .gte('created_at', start)
      .lte('created_at', end),
  ]);

  if (ordersRes.error) throw ordersRes.error;
  if (eventsRes.error) throw eventsRes.error;

  const salesByDay: Record<string, number> = {};
  const viewsByDay: Record<string, number> = {};

  (ordersRes.data || []).forEach((o) => {
    const d = o.created_at.split('T')[0];
    salesByDay[d] = (salesByDay[d] || 0) + 1;
  });
  (eventsRes.data || []).forEach((e) => {
    const d = e.created_at.split('T')[0];
    viewsByDay[d] = (viewsByDay[d] || 0) + 1;
  });

  const allDates = new Set([...Object.keys(salesByDay), ...Object.keys(viewsByDay)]);
  return Array.from(allDates)
    .sort()
    .map((date) => ({
      date,
      value: viewsByDay[date] ? ((salesByDay[date] || 0) / viewsByDay[date]) * 100 : 0,
    }));
}

export function useDashboardChart(period: DashboardPeriod, tab: ChartTab, compareEnabled: boolean) {
  const { sellerId, sellerProfileId } = useSellerId();

  return useQuery({
    queryKey: ['dashboard-chart', sellerProfileId, period, tab, compareEnabled],
    queryFn: async (): Promise<ChartData> => {
      if (!sellerProfileId || !sellerId) throw new Error('No seller profile');

      const { startDate, endDate, prevStartDate, prevEndDate } = getDateRange(period);
      const start = startDate.toISOString();
      const end = endDate.toISOString();

      let currentSeries = await fetchSeriesForTab(sellerProfileId, sellerId, tab, start, end);

      let previousSeries: TimeSeriesPoint[] = [];
      if (compareEnabled) {
        previousSeries = await fetchSeriesForTab(
          sellerProfileId,
          sellerId,
          tab,
          prevStartDate.toISOString(),
          prevEndDate.toISOString()
        );
      }

      // Weekly aggregation for 60d/90d periods
      const useWeekly = period === '60d' || period === '90d';
      if (useWeekly) {
        currentSeries = tab === 'conversion'
          ? currentSeries // conversion is already a rate, can't sum weeks naively
          : aggregateWeekly(currentSeries);
        if (compareEnabled && previousSeries.length > 0) {
          previousSeries = tab === 'conversion'
            ? previousSeries
            : aggregateWeekly(previousSeries);
        }
      }

      return { currentSeries, previousSeries };
    },
    enabled: !!sellerProfileId,
    staleTime: 5 * 60 * 1000,
  });
}
