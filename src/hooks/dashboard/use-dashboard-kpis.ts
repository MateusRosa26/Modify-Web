import { useQuery } from '@tanstack/react-query';
import { supabase } from '@lib/supabase';
import { useSellerId } from './use-seller-id';
import { type DashboardPeriod, type TimeSeriesPoint, getDateRange } from './constants';

export interface DashboardKpis {
  // Primary KPIs
  revenue: number;
  revenueChange: number;
  revenueSeries: TimeSeriesPoint[];
  sales: number;
  salesChange: number;
  salesSeries: TimeSeriesPoint[];
  conversionRate: number;
  conversionChange: number;
  conversionSeries: TimeSeriesPoint[];
  avgTicket: number;
  avgTicketChange: number;
  avgTicketSeries: TimeSeriesPoint[];
  // Secondary KPIs
  impressions: number;
  impressionsChange: number;
  storeViews: number;
  storeViewsChange: number;
  productViews: number;
  productViewsChange: number;
  cartAdds: number;
  cartAddsChange: number;
  favorites: number;
  favoritesChange: number;
}

function calcChange(current: number, previous: number): number {
  if (previous === 0) return current > 0 ? 100 : 0;
  return ((current - previous) / previous) * 100;
}

interface DailyMetricRow {
  date: string;
  store_views: number | null;
  product_views: number | null;
  product_impressions: number | null;
  cart_adds: number | null;
  sales_count: number | null;
  sales_revenue: number | null;
  avg_ticket: number | null;
  conversion_rate: number | null;
}

function aggregateRows(rows: DailyMetricRow[]) {
  return rows.reduce(
    (acc, row) => ({
      storeViews: acc.storeViews + (row.store_views ?? 0),
      productViews: acc.productViews + (row.product_views ?? 0),
      impressions: acc.impressions + (row.product_impressions ?? 0),
      cartAdds: acc.cartAdds + (row.cart_adds ?? 0),
      sales: acc.sales + (row.sales_count ?? 0),
      revenue: acc.revenue + (row.sales_revenue ?? 0),
    }),
    { storeViews: 0, productViews: 0, impressions: 0, cartAdds: 0, sales: 0, revenue: 0 }
  );
}

async function fetchDailyMetrics(
  sellerProfileId: string,
  startDateStr: string,
  endDateStr: string
): Promise<DailyMetricRow[]> {
  const { data, error } = await supabase
    .from('analytics_daily_metrics')
    .select(
      'date, store_views, product_views, product_impressions, cart_adds, sales_count, sales_revenue, avg_ticket, conversion_rate'
    )
    .eq('seller_id', sellerProfileId)
    .gte('date', startDateStr)
    .lte('date', endDateStr)
    .order('date', { ascending: true });

  if (error) throw error;
  return (data as DailyMetricRow[]) || [];
}

async function fetchFavorites(sellerProfileId: string): Promise<number> {
  const { data, error } = await supabase
    .from('products')
    .select('total_favorites_count')
    .eq('seller_id', sellerProfileId);

  if (error) throw error;
  return (data || []).reduce((sum, p) => sum + (p.total_favorites_count || 0), 0);
}

export function useDashboardKpis(period: DashboardPeriod) {
  const { sellerProfileId } = useSellerId();

  return useQuery({
    queryKey: ['dashboard-kpis', sellerProfileId, period],
    queryFn: async (): Promise<DashboardKpis> => {
      if (!sellerProfileId) throw new Error('No seller profile');

      const { startDate, endDate, prevStartDate, prevEndDate } = getDateRange(period);

      const startDateStr = startDate.toISOString().split('T')[0];
      const endDateStr = endDate.toISOString().split('T')[0];
      const prevStartDateStr = prevStartDate.toISOString().split('T')[0];
      const prevEndDateStr = prevEndDate.toISOString().split('T')[0];

      const [currentRows, prevRows, favorites] = await Promise.all([
        fetchDailyMetrics(sellerProfileId, startDateStr, endDateStr),
        fetchDailyMetrics(sellerProfileId, prevStartDateStr, prevEndDateStr),
        fetchFavorites(sellerProfileId),
      ]);

      // Aggregate current period
      const cur = aggregateRows(currentRows);
      const totalViews = cur.storeViews + cur.productViews;
      const conversionRate = totalViews > 0 ? (cur.sales / totalViews) * 100 : 0;
      const avgTicket = cur.sales > 0 ? cur.revenue / cur.sales : 0;

      // Aggregate previous period
      const prev = aggregateRows(prevRows);
      const prevTotalViews = prev.storeViews + prev.productViews;
      const prevConversionRate = prevTotalViews > 0 ? (prev.sales / prevTotalViews) * 100 : 0;
      const prevAvgTicket = prev.sales > 0 ? prev.revenue / prev.sales : 0;

      // Build time series for sparklines
      const revenueSeries: TimeSeriesPoint[] = currentRows.map((r) => ({
        date: r.date,
        value: r.sales_revenue ?? 0,
      }));

      const salesSeries: TimeSeriesPoint[] = currentRows.map((r) => ({
        date: r.date,
        value: r.sales_count ?? 0,
      }));

      const conversionSeries: TimeSeriesPoint[] = currentRows.map((r) => {
        const rowViews = (r.store_views ?? 0) + (r.product_views ?? 0);
        const rowSales = r.sales_count ?? 0;
        return {
          date: r.date,
          value: rowViews > 0 ? (rowSales / rowViews) * 100 : 0,
        };
      });

      const avgTicketSeries: TimeSeriesPoint[] = currentRows.map((r) => {
        const rowSales = r.sales_count ?? 0;
        const rowRevenue = r.sales_revenue ?? 0;
        return {
          date: r.date,
          value: rowSales > 0 ? rowRevenue / rowSales : 0,
        };
      });

      return {
        revenue: cur.revenue,
        revenueChange: calcChange(cur.revenue, prev.revenue),
        revenueSeries,
        sales: cur.sales,
        salesChange: calcChange(cur.sales, prev.sales),
        salesSeries,
        conversionRate,
        conversionChange: calcChange(conversionRate, prevConversionRate),
        conversionSeries,
        avgTicket,
        avgTicketChange: calcChange(avgTicket, prevAvgTicket),
        avgTicketSeries,
        impressions: cur.impressions,
        impressionsChange: calcChange(cur.impressions, prev.impressions),
        storeViews: cur.storeViews,
        storeViewsChange: calcChange(cur.storeViews, prev.storeViews),
        productViews: cur.productViews,
        productViewsChange: calcChange(cur.productViews, prev.productViews),
        cartAdds: cur.cartAdds,
        cartAddsChange: calcChange(cur.cartAdds, prev.cartAdds),
        favorites,
        favoritesChange: 0, // no temporal comparison for favorites
      };
    },
    enabled: !!sellerProfileId,
    staleTime: 5 * 60 * 1000,
  });
}
