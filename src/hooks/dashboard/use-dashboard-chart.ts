import { useQuery } from '@tanstack/react-query';
import { supabase } from '@lib/supabase';
import { useSellerId } from './use-seller-id';
import {
  type DashboardPeriod,
  type TimeSeriesPoint,
  getDateRange,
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

// Column mapping for each chart tab
const TAB_COLUMN_MAP: Record<ChartTab, string[]> = {
  revenue: ['sales_revenue'],
  sales: ['sales_count'],
  visits: ['store_views', 'product_views'],
  product_views: ['product_views'],
  cart_adds: ['cart_adds'],
  conversion: ['conversion_rate'],
};

interface DailyMetricRow {
  date: string;
  store_views: number;
  product_views: number;
  cart_adds: number;
  sales_count: number;
  sales_revenue: number;
  conversion_rate: number;
}

function mapRowToValue(row: DailyMetricRow, tab: ChartTab): number {
  switch (tab) {
    case 'revenue':
      return row.sales_revenue || 0;
    case 'sales':
      return row.sales_count || 0;
    case 'visits':
      return (row.store_views || 0) + (row.product_views || 0);
    case 'product_views':
      return row.product_views || 0;
    case 'cart_adds':
      return row.cart_adds || 0;
    case 'conversion':
      return row.conversion_rate || 0;
    default:
      return 0;
  }
}

async function fetchSeries(
  sellerProfileId: string,
  tab: ChartTab,
  startStr: string,
  endStr: string
): Promise<TimeSeriesPoint[]> {
  const { data, error } = await supabase
    .from('analytics_daily_metrics')
    .select('date, store_views, product_views, cart_adds, sales_count, sales_revenue, conversion_rate')
    .eq('seller_id', sellerProfileId)
    .gte('date', startStr)
    .lte('date', endStr)
    .order('date', { ascending: true });

  if (error) throw error;

  return (data || []).map((row) => ({
    date: row.date,
    value: mapRowToValue(row as DailyMetricRow, tab),
  }));
}

export function useDashboardChart(period: DashboardPeriod, tab: ChartTab, compareEnabled: boolean) {
  const { sellerProfileId } = useSellerId();

  return useQuery({
    queryKey: ['dashboard-chart', sellerProfileId, period, tab, compareEnabled],
    queryFn: async (): Promise<ChartData> => {
      if (!sellerProfileId) throw new Error('No seller profile');

      const { startDate, endDate, prevStartDate, prevEndDate } = getDateRange(period);
      const start = startDate.toISOString().split('T')[0];
      const end = endDate.toISOString().split('T')[0];

      let currentSeries = await fetchSeries(sellerProfileId, tab, start, end);

      let previousSeries: TimeSeriesPoint[] = [];
      if (compareEnabled) {
        previousSeries = await fetchSeries(
          sellerProfileId,
          tab,
          prevStartDate.toISOString().split('T')[0],
          prevEndDate.toISOString().split('T')[0]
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
