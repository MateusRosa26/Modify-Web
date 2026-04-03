import { useQuery } from '@tanstack/react-query';
import { supabase } from '@lib/supabase';
import { useSellerId } from './use-seller-id';
import {
  type DashboardPeriod,
  type RecencyLevel,
  type FrequencyLevel,
  SUCCESS_STATUSES,
  SEGMENT_MAP,
  LOYALTY_THRESHOLD,
  HEALTH_GROUPS,
  classifyCustomer,
  getDateRange,
} from './constants';

export interface CustomerSegment {
  key: string;
  name: string;
  count: number;
  percentage: number;
  color: string;
  justification: string;
  suggestedAction: string;
}

export interface HealthGroupData {
  key: string;
  label: string;
  color: string;
  segments: CustomerSegment[];
  customerCount: number;
  revenue: number;
}

export interface DashboardCustomers {
  healthGroups: HealthGroupData[];
  segments: CustomerSegment[];
  totalCustomers: number;
  uniqueCustomersPeriod: number;
  repeatRate: number;
  churnRate: number;
  loyalRevenue: number;
  loyalRevenuePercentage: number;
  cartAbandonment: number;
}

export function useDashboardCustomers(period: DashboardPeriod, enabled = true) {
  const { sellerId, sellerProfileId } = useSellerId();

  return useQuery({
    queryKey: ['dashboard-customers', sellerProfileId, period],
    queryFn: async (): Promise<DashboardCustomers> => {
      if (!sellerProfileId || !sellerId) throw new Error('No seller profile');

      const { startDate, endDate } = getDateRange(period);
      const start = startDate.toISOString();
      const end = endDate.toISOString();

      // Fetch all successful orders ALL TIME for segmentation (uses sellerProfileId)
      const [allOrdersRes, periodOrdersRes, cartEventsRes] = await Promise.all([
        supabase
          .from('orders')
          .select('user_id, created_at, total_amount')
          .eq('seller_id', sellerProfileId)
          .in('status', [...SUCCESS_STATUSES])
          .limit(10000),
        // Period orders for unique customers count
        supabase
          .from('orders')
          .select('user_id, total_amount')
          .eq('seller_id', sellerProfileId)
          .in('status', [...SUCCESS_STATUSES])
          .gte('created_at', start)
          .lte('created_at', end),
        // Cart events for abandonment (uses sellerId - auth uid)
        supabase
          .from('analytics_events')
          .select('event_data')
          .eq('seller_id', sellerId)
          .eq('event_type', 'cart_add')
          .gte('created_at', start)
          .lte('created_at', end),
      ]);

      const allOrders = allOrdersRes.data || [];
      const periodOrders = periodOrdersRes.data || [];
      const cartEvents = cartEventsRes.data || [];

      // Build customer map: { userId: { count, lastPurchase, totalRevenue } }
      const customers: Record<string, { count: number; lastPurchase: Date; totalRevenue: number }> = {};
      allOrders.forEach((order) => {
        if (!order.user_id) return;
        if (!customers[order.user_id]) {
          customers[order.user_id] = { count: 0, lastPurchase: new Date(0), totalRevenue: 0 };
        }
        customers[order.user_id].count++;
        customers[order.user_id].totalRevenue += parseFloat(order.total_amount || '0');
        const date = new Date(order.created_at);
        if (date > customers[order.user_id].lastPurchase) {
          customers[order.user_id].lastPurchase = date;
        }
      });

      // Classify each customer into segments
      const today = new Date();
      const segmentCounts: Record<string, number> = {};
      const totalCustomers = Object.keys(customers).length;

      Object.values(customers).forEach((data) => {
        const daysSince = Math.floor((today.getTime() - data.lastPurchase.getTime()) / (1000 * 60 * 60 * 24));
        const { key } = classifyCustomer(daysSince, data.count);
        segmentCounts[key] = (segmentCounts[key] || 0) + 1;
      });

      // Build segment array (only segments with count > 0)
      const segments: CustomerSegment[] = [];
      const recencyLevels: RecencyLevel[] = ['recent', 'distant', 'very_distant'];
      const frequencyLevels: FrequencyLevel[] = ['new', 'recurring', 'loyal'];

      recencyLevels.forEach((r) => {
        frequencyLevels.forEach((f) => {
          const key = `${r}_${f}`;
          const count = segmentCounts[key] || 0;
          if (count > 0) {
            const info = SEGMENT_MAP[r][f];
            segments.push({
              key,
              name: info.name,
              count,
              percentage: totalCustomers > 0 ? (count / totalCustomers) * 100 : 0,
              color: info.color,
              justification: info.justification,
              suggestedAction: info.suggestedAction,
            });
          }
        });
      });

      // Unique customers in period
      const uniquePeriodIds = new Set(periodOrders.map((o) => o.user_id).filter(Boolean));
      const uniqueCustomersPeriod = uniquePeriodIds.size;

      // Repeat rate: % of all-time customers with 2+ orders
      const repeatCustomers = Object.values(customers).filter((c) => c.count >= 2).length;
      const repeatRate = totalCustomers > 0 ? (repeatCustomers / totalCustomers) * 100 : 0;

      // Loyal revenue: revenue from customers with LOYALTY_THRESHOLD+ orders
      const totalRevenue = Object.values(customers).reduce((sum, c) => sum + c.totalRevenue, 0);
      const loyalRevenue = Object.values(customers)
        .filter((c) => c.count >= LOYALTY_THRESHOLD)
        .reduce((sum, c) => sum + c.totalRevenue, 0);
      const loyalRevenuePercentage = totalRevenue > 0 ? (loyalRevenue / totalRevenue) * 100 : 0;

      // Cart abandonment
      const uniqueCarts = new Set(
        cartEvents.map((e) => (e.event_data as Record<string, unknown> | null)?.user_id).filter(Boolean)
      ).size;
      const periodSales = periodOrders.length;
      const abandoned = Math.max(0, uniqueCarts - periodSales);
      const cartAbandonment = uniqueCarts > 0 ? (abandoned / uniqueCarts) * 100 : 0;

      // Build revenue per segment in a single pass
      const segmentRevenue: Record<string, number> = {};
      Object.values(customers).forEach((data) => {
        const daysSince = Math.floor((today.getTime() - data.lastPurchase.getTime()) / (1000 * 60 * 60 * 24));
        const { key } = classifyCustomer(daysSince, data.count);
        segmentRevenue[key] = (segmentRevenue[key] || 0) + data.totalRevenue;
      });

      // Build health groups
      const healthGroups: HealthGroupData[] = Object.entries(HEALTH_GROUPS).map(
        ([groupKey, groupInfo]) => {
          const groupSegments = segments.filter((s) => groupInfo.segments.includes(s.key));
          const groupCustomerCount = groupSegments.reduce((sum, s) => sum + s.count, 0);
          const groupRevenue = groupInfo.segments.reduce((sum, key) => sum + (segmentRevenue[key] || 0), 0);

          return {
            key: groupKey,
            label: groupInfo.label,
            color: groupInfo.color,
            segments: groupSegments,
            customerCount: groupCustomerCount,
            revenue: groupRevenue,
          };
        }
      );

      // Churn: % of customers NOT in active group
      const activeCount = healthGroups.find((g) => g.key === 'active')?.customerCount ?? 0;
      const churnRate = totalCustomers > 0
        ? ((totalCustomers - activeCount) / totalCustomers) * 100
        : 0;

      return {
        healthGroups,
        segments,
        totalCustomers,
        uniqueCustomersPeriod,
        repeatRate,
        churnRate,
        loyalRevenue,
        loyalRevenuePercentage,
        cartAbandonment,
      };
    },
    enabled: enabled && !!sellerProfileId,
    staleTime: 15 * 60 * 1000,
  });
}
