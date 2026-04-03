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

async function fetchEventCount(authUserId: string, eventType: string, start: string, end: string) {
  // analytics_events uses auth user_id as seller_id, NOT seller_profiles.id
  const { data, error } = await supabase
    .from('analytics_events')
    .select('created_at')
    .eq('seller_id', authUserId)
    .eq('event_type', eventType)
    .gte('created_at', start)
    .lte('created_at', end);

  if (error) throw error;
  return data || [];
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
        fetchEventCount(sellerId, 'product_impression', start, end),
        fetchEventCount(sellerId, 'product_impression', prevStart, prevEnd),
        fetchEventCount(sellerId, 'store_view', start, end),
        fetchEventCount(sellerId, 'store_view', prevStart, prevEnd),
        fetchEventCount(sellerId, 'product_view', start, end),
        fetchEventCount(sellerId, 'product_view', prevStart, prevEnd),
        fetchEventCount(sellerId, 'cart_add', start, end),
        fetchEventCount(sellerId, 'cart_add', prevStart, prevEnd),
        fetchFavorites(sellerProfileId),
      ]);

      // Current period calculations
      const revenue = currentOrders.reduce((sum, o) => sum + parseFloat(o.total_amount || '0'), 0);
      const sales = currentOrders.length;
      const impressions = currentImpressions.length;
      const storeViews = currentStoreViews.length;
      const productViews = currentProductViews.length;
      const cartAdds = currentCartAdds.length;
      const totalViews = storeViews + productViews;
      const conversionRate = totalViews > 0 ? (sales / totalViews) * 100 : 0;
      const avgTicket = sales > 0 ? revenue / sales : 0;

      // Previous period calculations
      const prevRevenue = prevOrders.reduce((sum, o) => sum + parseFloat(o.total_amount || '0'), 0);
      const prevSales = prevOrders.length;
      const prevImpressionsCount = prevImpressions.length;
      const prevStoreViewsCount = prevStoreViews.length;
      const prevProductViewsCount = prevProductViews.length;
      const prevCartAddsCount = prevCartAdds.length;
      const prevTotalViews = prevStoreViewsCount + prevProductViewsCount;
      const prevConversionRate = prevTotalViews > 0 ? (prevSales / prevTotalViews) * 100 : 0;
      const prevAvgTicket = prevSales > 0 ? prevRevenue / prevSales : 0;

      // Time series for sparklines
      const revenueSeries = groupByDay(
        currentOrders.map((o) => ({ created_at: o.created_at, value: parseFloat(o.total_amount || '0') }))
      );
      const salesSeries = countByDay(currentOrders);

      // Build daily views for conversion series
      const viewsByDay: Record<string, number> = {};
      const salesByDay: Record<string, number> = {};
      [...currentStoreViews, ...currentProductViews].forEach((e) => {
        const date = e.created_at.split('T')[0];
        viewsByDay[date] = (viewsByDay[date] || 0) + 1;
      });
      currentOrders.forEach((o) => {
        const date = o.created_at.split('T')[0];
        salesByDay[date] = (salesByDay[date] || 0) + 1;
      });

      const allDates = new Set([...Object.keys(viewsByDay), ...Object.keys(salesByDay)]);
      const conversionSeries = Array.from(allDates)
        .sort()
        .map((date) => ({
          date,
          value: viewsByDay[date] ? ((salesByDay[date] || 0) / viewsByDay[date]) * 100 : 0,
        }));

      const salesByDate = Object.fromEntries(salesSeries.map((s) => [s.date, s.value]));
      const avgTicketSeries = revenueSeries.map((point) => ({
        date: point.date,
        value: salesByDate[point.date] ? point.value / salesByDate[point.date] : 0,
      }));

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
