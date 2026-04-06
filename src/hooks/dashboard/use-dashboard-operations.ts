import { useQuery } from '@tanstack/react-query';
import { supabase } from '@lib/supabase';
import { useSellerId } from './use-seller-id';
import {
  type DashboardPeriod,
  SUCCESS_STATUSES,
  getDateRange,
} from './constants';

export interface StockAlert {
  productId: string;
  productName: string;
  quantity: number;
  sales: number;
  severity: 'critical' | 'warning';
}

export interface DashboardOperations {
  avgRating: number;
  cancelCount: number;
  cancelRate: number;
  refundCount: number;
  refundRate: number;
  activeProducts: number;
  totalStock: number;
  stockValue: number;
  awaitingShipment: number;
  stockAlerts: StockAlert[];
}

export function useDashboardOperations(period: DashboardPeriod, enabled = true) {
  const { sellerProfileId } = useSellerId();

  return useQuery({
    queryKey: ['dashboard-operations', sellerProfileId, period],
    queryFn: async (): Promise<DashboardOperations> => {
      if (!sellerProfileId) throw new Error('No seller profile');

      const { startDate, endDate } = getDateRange(period);
      const start = startDate.toISOString();
      const end = endDate.toISOString();

      // 90-day window for rating
      const ratingStart = new Date();
      ratingStart.setDate(ratingStart.getDate() - 90);

      const [
        ratingRes,
        allOrdersRes,
        cancelledRes,
        refundedRes,
        activeProductsRes,
        inventoryRes,
        awaitingRes,
        uniquePiecesRes,
        periodSalesRes,
      ] = await Promise.all([
        // Average rating (from products table — includes inactive/sold out)
        supabase
          .from('products')
          .select('average_rating')
          .eq('seller_id', sellerProfileId)
          .in('status', ['ACTIVE', 'DISCONTINUED', 'SOLD_OUT'])
          .gt('average_rating', 0),
        // Total orders in period (for rate calculation)
        supabase
          .from('orders')
          .select('id', { count: 'exact', head: true })
          .eq('seller_id', sellerProfileId)
          .gte('created_at', start)
          .lte('created_at', end),
        // Cancelled orders
        supabase
          .from('orders')
          .select('id', { count: 'exact', head: true })
          .eq('seller_id', sellerProfileId)
          .eq('status', 'CANCELLED')
          .gte('created_at', start)
          .lte('created_at', end),
        // Refunded orders
        supabase
          .from('orders')
          .select('id', { count: 'exact', head: true })
          .eq('seller_id', sellerProfileId)
          .eq('status', 'REFUNDED')
          .gte('created_at', start)
          .lte('created_at', end),
        // Active products count
        supabase
          .from('products')
          .select('id', { count: 'exact', head: true })
          .eq('seller_id', sellerProfileId)
          .eq('status', 'ACTIVE'),
        // Total stock (ACTIVE + DISCONTINUED + SOLD_OUT — matches inventory page)
        supabase
          .from('product_inventory')
          .select('quantity, product_id, products!inner(seller_id, name, status, price, sale_price)')
          .eq('products.seller_id', sellerProfileId)
          .in('products.status', ['ACTIVE', 'DISCONTINUED', 'SOLD_OUT']),
        // Awaiting shipment
        supabase
          .from('orders')
          .select('id', { count: 'exact', head: true })
          .eq('seller_id', sellerProfileId)
          .eq('status', 'READY_TO_SHIP'),
        // Unique piece product IDs to exclude from stock alerts
        supabase
          .from('product_exclusivity')
          .select('product_id, products!inner(seller_id)')
          .eq('exclusivity_type', 'unique_piece')
          .eq('products.seller_id', sellerProfileId),
        // Sales by product in period (for stock alert context)
        supabase
          .from('orders')
          .select('order_items(product_id, quantity)')
          .eq('seller_id', sellerProfileId)
          .in('status', [...SUCCESS_STATUSES])
          .gte('created_at', start)
          .lte('created_at', end),
      ]);

      // Average rating (across all active products with reviews)
      const ratedProducts = ratingRes.data || [];
      const avgRating = ratedProducts.length > 0
        ? ratedProducts.reduce((sum, r) => sum + (r.average_rating || 0), 0) / ratedProducts.length
        : 0;

      // Cancel/refund rates
      const totalOrders = allOrdersRes.count || 0;
      const cancelCount = cancelledRes.count || 0;
      const refundCount = refundedRes.count || 0;
      const cancelRate = totalOrders > 0 ? (cancelCount / totalOrders) * 100 : 0;
      const refundRate = totalOrders > 0 ? (refundCount / totalOrders) * 100 : 0;

      // Stock
      const inventoryItems = inventoryRes.data || [];
      const totalStock = inventoryItems.reduce((sum, item) => sum + (item.quantity || 0), 0);

      const stockValue = inventoryItems.reduce((sum, item) => {
        const prod = item.products as unknown as { seller_id: string; name: string; status: string; price: number; sale_price: number | null };
        const effectivePrice = (prod?.sale_price && prod.sale_price > 0) ? prod.sale_price : (prod?.price || 0);
        return sum + (item.quantity || 0) * Number(effectivePrice);
      }, 0);

      // Unique piece product IDs to exclude from stock alerts
      const uniquePieceIds = new Set((uniquePiecesRes.data || []).map((p) => p.product_id));

      // Sales by product in period (for stock alert context)
      const salesByProduct: Record<string, number> = {};
      (periodSalesRes.data || []).forEach((order) => {
        const items = Array.isArray(order.order_items) ? order.order_items : [];
        items.forEach((item: { product_id?: string; quantity?: number }) => {
          if (!item.product_id) return;
          salesByProduct[item.product_id] = (salesByProduct[item.product_id] || 0) + (item.quantity || 1);
        });
      });

      // Stock alerts: products with quantity <= 3 (excluding unique pieces)
      const productStockMap: Record<string, { name: string; quantity: number }> = {};
      inventoryItems.forEach((item) => {
        const pid = item.product_id;
        const prod = item.products as unknown as { seller_id: string; name: string; status: string };
        if (!productStockMap[pid]) {
          productStockMap[pid] = { name: prod?.name || '', quantity: 0 };
        }
        productStockMap[pid].quantity += item.quantity || 0;
      });

      const stockAlerts: StockAlert[] = Object.entries(productStockMap)
        .filter(([pid, data]) => data.quantity <= 3 && !uniquePieceIds.has(pid))
        .map(([productId, data]) => ({
          productId,
          productName: data.name,
          quantity: data.quantity,
          sales: salesByProduct[productId] || 0,
          severity: data.quantity <= 1 ? 'critical' as const : 'warning' as const,
        }))
        .sort((a, b) => a.quantity - b.quantity)
        .slice(0, 10);

      return {
        avgRating,
        cancelCount,
        cancelRate,
        refundCount,
        refundRate,
        activeProducts: activeProductsRes.count || 0,
        totalStock,
        stockValue,
        awaitingShipment: awaitingRes.count || 0,
        stockAlerts,
      };
    },
    enabled: enabled && !!sellerProfileId,
    staleTime: 15 * 60 * 1000,
  });
}
