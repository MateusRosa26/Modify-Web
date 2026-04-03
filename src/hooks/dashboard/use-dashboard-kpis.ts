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

async function fetchOrderData(sellerProfileId: string, start: string, end: string) {
  const { data, error } = await supabase
    .from('orders')
    .select('total_amount, created_at')
    .eq('seller_id', sellerProfileId)
    .in('status', [...SUCCESS_STATUSES])
    .gte('created_at', start)
    .lte('created_at', end);

  if (error) throw error;
  return data || [];
}

async function fetchEventData(authUserId: string, eventType: string, start: string, end: string) {
  // analytics_events uses auth user_id as seller_id, NOT seller_profiles.id
  const { count, error } = await supabase
    .from('analytics_events')
    .select('id', { count: 'exact', head: true })
    .eq('seller_id', authUserId)
    .eq('event_type', eventType)
    .gte('created_at', start)
    .lte('created_at', end);

  if (error) throw error;
  return count ?? 0;
}

async function fetchFavorites(sellerProfileId: string) {
  const { data, error } = await supabase
    .from('products')
    .select('total_favorites_count')
    .eq('seller_id', sellerProfileId);

  if (error) throw error;
  return (data || []).reduce((sum, p) => sum + (p.total_favorites_count || 0), 0);
}

export function useDashboardKpis(period: DashboardPeriod) {
  const { sellerId, sellerProfileId } = useSellerId();

  return useQuery({
    queryKey: ['dashboard-kpis', sellerProfileId, period],
    queryFn: async (): Promise<DashboardKpis> => {
      if (!sellerProfileId || !sellerId) throw new Error('No seller profile');

      const { startDate, endDate, prevStartDate, prevEndDate } = getDateRange(period);
      const start = startDate.toISOString();
      const end = endDate.toISOString();
      const prevStart = prevStartDate.toISOString();
      const prevEnd = prevEndDate.toISOString();

      // Temporary debug — remove after fixing dashboard data issue
      console.log('[useDashboardKpis] Fetching with:', { sellerId, sellerProfileId, start, end });

      // Parallel fetch all data
      // orders/products use sellerProfileId, analytics_events use sellerId (auth uid)
      const [
        currentOrders,
        prevOrders,
        currentImpressions,
        prevImpressions,
        currentStoreViews,
        prevStoreViews,
        currentProductViews,
        prevProductViews,
        currentCartAdds,
        prevCartAdds,
        favorites,
      ] = await Promise.all([
        fetchOrderData(sellerProfileId, start, end),
        fetchOrderData(sellerProfileId, prevStart, prevEnd),
        fetchEventData(sellerId, 'product_impression', start, end),
        fetchEventData(sellerId, 'product_impression', prevStart, prevEnd),
        fetchEventData(sellerId, 'store_view', start, end),
        fetchEventData(sellerId, 'store_view', prevStart, prevEnd),
        fetchEventData(sellerId, 'product_view', start, end),
        fetchEventData(sellerId, 'product_view', prevStart, prevEnd),
        fetchEventData(sellerId, 'cart_add', start, end),
        fetchEventData(sellerId, 'cart_add', prevStart, prevEnd),
        fetchFavorites(sellerProfileId),
      ]);

      // Current period calculations
      const revenue = currentOrders.reduce((sum, o) => sum + parseFloat(o.total_amount || '0'), 0);
      const sales = currentOrders.length;
      const impressions = currentImpressions;
      const storeViews = currentStoreViews;
      const productViews = currentProductViews;
      const cartAdds = currentCartAdds;
      const totalViews = storeViews + productViews;
      const conversionRate = totalViews > 0 ? (sales / totalViews) * 100 : 0;
      const avgTicket = sales > 0 ? revenue / sales : 0;

      // Previous period calculations
      const prevRevenue = prevOrders.reduce((sum, o) => sum + parseFloat(o.total_amount || '0'), 0);
      const prevSales = prevOrders.length;
      const prevImpressionsCount = prevImpressions;
      const prevStoreViewsCount = prevStoreViews;
      const prevProductViewsCount = prevProductViews;
      const prevCartAddsCount = prevCartAdds;
      const prevTotalViews = prevStoreViewsCount + prevProductViewsCount;
      const prevConversionRate = prevTotalViews > 0 ? (prevSales / prevTotalViews) * 100 : 0;
      const prevAvgTicket = prevSales > 0 ? prevRevenue / prevSales : 0;

      // Time series for sparklines
      const revenueSeries = groupByDay(
        currentOrders.map((o) => ({ created_at: o.created_at, value: parseFloat(o.total_amount || '0') }))
      );
      const salesSeries = countByDay(currentOrders);

      // Distribute conversion rate proportionally across sales series dates
      const conversionSeries = salesSeries.map((point) => ({
        date: point.date,
        value: totalViews > 0 ? ((point.value / (sales || 1)) * conversionRate) : 0,
      }));

      const salesByDate = Object.fromEntries(salesSeries.map((s) => [s.date, s.value]));
      const avgTicketSeries = revenueSeries.map((point) => ({
        date: point.date,
        value: salesByDate[point.date] ? point.value / salesByDate[point.date] : 0,
      }));

      // Temporary debug — remove after fixing dashboard data issue
      console.log('[useDashboardKpis] Results:', {
        storeViews, productViews, impressions, cartAdds, sales, revenue,
      });

      return {
        revenue,
        revenueChange: calcChange(revenue, prevRevenue),
        revenueSeries,
        sales,
        salesChange: calcChange(sales, prevSales),
        salesSeries,
        conversionRate,
        conversionChange: calcChange(conversionRate, prevConversionRate),
        conversionSeries,
        avgTicket,
        avgTicketChange: calcChange(avgTicket, prevAvgTicket),
        avgTicketSeries,
        impressions,
        impressionsChange: calcChange(impressions, prevImpressionsCount),
        storeViews,
        storeViewsChange: calcChange(storeViews, prevStoreViewsCount),
        productViews,
        productViewsChange: calcChange(productViews, prevProductViewsCount),
        cartAdds,
        cartAddsChange: calcChange(cartAdds, prevCartAddsCount),
        favorites,
        favoritesChange: 0, // no temporal comparison for favorites
      };
    },
    enabled: !!sellerProfileId,
    staleTime: 5 * 60 * 1000,
  });
}
