import { useQuery } from '@tanstack/react-query';
import { supabase } from '@lib/supabase';
import { useSellerId } from './use-seller-id';
import {
  type DashboardPeriod,
  SUCCESS_STATUSES,
  getDateRange,
} from './constants';

export interface ProductRow {
  id: string;
  name: string;
  imageUrl: string | null;
  impressions: number;
  views: number;
  cartAdds: number;
  sales: number;
  revenue: number;
  conversionRate: number;
  trend: 'up' | 'stable' | 'down';
  categoryName: string | null;
}

export interface DashboardProducts {
  products: ProductRow[];
  categoryData: { name: string; value: number; color: string }[];
  categorySalesData: { name: string; value: number; color: string }[];
  categoryViewsData: { name: string; value: number; color: string }[];
  colorData: { name: string; value: number; hex: string }[];
  sizeData: { size: string; count: number }[];
}

const CATEGORY_COLORS = ['#e6a57e', '#c28358', '#a67245', '#8a6132', '#d4b59e', '#b8927a', '#967256'];

const SIZE_ORDER: Record<string, number> = { 'PP': 0, 'P': 1, 'M': 2, 'G': 3, 'GG': 4, 'XG': 5, 'XXG': 6 };

interface OrderItem {
  product_id?: string;
  quantity?: number;
  unit_price?: string;
  selected_color?: string;
  selected_size?: string;
}

export function useDashboardProducts(period: DashboardPeriod, enabled = true) {
  const { sellerId, sellerProfileId } = useSellerId();

  return useQuery({
    queryKey: ['dashboard-products', sellerProfileId, period],
    queryFn: async (): Promise<DashboardProducts> => {
      if (!sellerProfileId || !sellerId) throw new Error('No seller profile');

      const { startDate, endDate, prevStartDate, prevEndDate } = getDateRange(period);
      const start = startDate.toISOString();
      const end = endDate.toISOString();
      const prevStart = prevStartDate.toISOString();
      const prevEnd = prevEndDate.toISOString();

      // Fetch all data in parallel
      const [productsRes, currentOrdersRes, prevOrdersRes, metricsRes, colorsRes] = await Promise.all([
        // All seller products (uses sellerProfileId)
        supabase
          .from('products')
          .select('id, name, images, category_id, product_categories(name)')
          .eq('seller_id', sellerProfileId)
          .eq('status', 'ACTIVE'),
        // Current period orders with items (uses sellerProfileId)
        supabase
          .from('orders')
          .select('id, total_amount, created_at, order_items(product_id, quantity, unit_price, selected_color, selected_size)')
          .eq('seller_id', sellerProfileId)
          .in('status', [...SUCCESS_STATUSES])
          .gte('created_at', start)
          .lte('created_at', end),
        // Previous period orders for trend (uses sellerProfileId)
        supabase
          .from('orders')
          .select('id, order_items(product_id, quantity)')
          .eq('seller_id', sellerProfileId)
          .in('status', [...SUCCESS_STATUSES])
          .gte('created_at', prevStart)
          .lte('created_at', prevEnd),
        // Product metrics for views (uses sellerId - auth uid)
        supabase
          .from('analytics_product_metrics')
          .select('product_id, views')
          .eq('seller_id', sellerId)
          .gte('date', start.split('T')[0])
          .lte('date', end.split('T')[0]),
        // Standard colors for hex lookup
        supabase
          .from('standard_colors')
          .select('name, hex_code')
          .eq('is_active', true),
      ]);

      // Cart adds and impressions per product (uses sellerId for analytics_events)
      const [cartAddEventsRes, impressionEventsRes] = await Promise.all([
        supabase
          .from('analytics_events')
          .select('product_id')
          .eq('seller_id', sellerId)
          .eq('event_type', 'cart_add')
          .gte('created_at', start)
          .lte('created_at', end),
        supabase
          .from('analytics_events')
          .select('product_id')
          .eq('seller_id', sellerId)
          .eq('event_type', 'product_impression')
          .gte('created_at', start)
          .lte('created_at', end),
      ]);

      const cartAddsByProduct: Record<string, number> = {};
      (cartAddEventsRes.data || []).forEach((e) => {
        const pid = e.product_id;
        if (pid) cartAddsByProduct[pid] = (cartAddsByProduct[pid] || 0) + 1;
      });

      const impressionsByProduct: Record<string, number> = {};
      (impressionEventsRes.data || []).forEach((e) => {
        const pid = e.product_id;
        if (pid) impressionsByProduct[pid] = (impressionsByProduct[pid] || 0) + 1;
      });

      const products = productsRes.data || [];
      const currentOrders = currentOrdersRes.data || [];
      const prevOrders = prevOrdersRes.data || [];
      const metrics = metricsRes.data || [];
      const standardColors = colorsRes.data || [];

      // Build color hex map
      const colorHexMap: Record<string, string> = {};
      standardColors.forEach((c) => {
        colorHexMap[c.name?.toLowerCase() || ''] = c.hex_code || '#a3a3a3';
      });

      // Aggregate views by product
      const viewsByProduct: Record<string, number> = {};
      metrics.forEach((m) => {
        viewsByProduct[m.product_id] = (viewsByProduct[m.product_id] || 0) + (m.views || 0);
      });

      // Aggregate current period sales by product
      const salesByProduct: Record<string, { sales: number; revenue: number }> = {};
      const colorCounts: Record<string, number> = {};
      const sizeCounts: Record<string, number> = {};
      const categoryRevenue: Record<string, number> = {};
      const categorySales: Record<string, number> = {};
      const categoryViews: Record<string, number> = {};

      // Build product-to-category map for order item lookups
      const productCategoryMap: Record<string, string> = {};
      products.forEach((p) => {
        const cat = p.product_categories as { name?: string } | null;
        if (cat?.name) productCategoryMap[p.id] = cat.name;
      });

      currentOrders.forEach((order) => {
        const items = Array.isArray(order.order_items) ? order.order_items : [];
        items.forEach((item: OrderItem) => {
          if (!item.product_id) return;
          if (!salesByProduct[item.product_id]) {
            salesByProduct[item.product_id] = { sales: 0, revenue: 0 };
          }
          salesByProduct[item.product_id].sales += item.quantity || 1;
          salesByProduct[item.product_id].revenue += parseFloat(item.unit_price || '0') * (item.quantity || 1);

          // Category sales aggregation
          const catName = productCategoryMap[item.product_id as string];
          if (catName) {
            categorySales[catName] = (categorySales[catName] || 0) + (Number(item.quantity) || 1);
          }

          // Color aggregation
          if (item.selected_color) {
            const color = item.selected_color;
            colorCounts[color] = (colorCounts[color] || 0) + (item.quantity || 1);
          }

          // Size aggregation
          if (item.selected_size) {
            sizeCounts[item.selected_size] = (sizeCounts[item.selected_size] || 0) + (item.quantity || 1);
          }
        });
      });

      // Aggregate previous period sales by product (for trend)
      const prevSalesByProduct: Record<string, number> = {};
      prevOrders.forEach((order) => {
        const items = Array.isArray(order.order_items) ? order.order_items : [];
        items.forEach((item: OrderItem) => {
          if (!item.product_id) return;
          prevSalesByProduct[item.product_id] = (prevSalesByProduct[item.product_id] || 0) + (item.quantity || 1);
        });
      });

      // Build product rows
      const productRows: ProductRow[] = products.map((p) => {
        const views = viewsByProduct[p.id] || 0;
        const pSales = salesByProduct[p.id] || { sales: 0, revenue: 0 };
        const prevSales = prevSalesByProduct[p.id] || 0;
        const conversionRate = views > 0 ? (pSales.sales / views) * 100 : 0;

        // Trend calculation
        let trend: 'up' | 'stable' | 'down' = 'stable';
        if (prevSales > 0) {
          const change = ((pSales.sales - prevSales) / prevSales) * 100;
          if (change > 15) trend = 'up';
          else if (change < -15) trend = 'down';
        } else if (pSales.sales > 0) {
          trend = 'up';
        }

        // Get primary image URL (or first image)
        const images = Array.isArray(p.images) ? p.images : [];
        const primaryImg = images.find((img: Record<string, unknown>) => img.is_primary);
        const firstImg = primaryImg || images[0];
        const imageUrl = firstImg
          ? (typeof firstImg === 'string' ? firstImg : (firstImg as Record<string, unknown>)?.image as string || null)
          : null;

        // Category name
        const cat = p.product_categories as { name?: string } | null;
        const categoryName = cat?.name ?? null;

        // Aggregate category revenue
        if (categoryName && pSales.revenue > 0) {
          categoryRevenue[categoryName] = (categoryRevenue[categoryName] || 0) + pSales.revenue;
        }

        return {
          id: p.id,
          name: p.name,
          imageUrl,
          impressions: impressionsByProduct[p.id] || 0,
          views,
          cartAdds: cartAddsByProduct[p.id] || 0,
          sales: pSales.sales,
          revenue: pSales.revenue,
          conversionRate,
          trend,
          categoryName,
        };
      });

      // Sort by revenue desc
      productRows.sort((a, b) => b.revenue - a.revenue);

      // Aggregate views by category
      products.forEach((p) => {
        const cat = p.product_categories as { name?: string } | null;
        const catViewName = cat?.name;
        if (catViewName && viewsByProduct[p.id]) {
          categoryViews[catViewName] = (categoryViews[catViewName] || 0) + viewsByProduct[p.id];
        }
      });

      // Build category pie data
      const categoryData = Object.entries(categoryRevenue)
        .sort(([, a], [, b]) => b - a)
        .map(([name, value], i) => ({
          name,
          value,
          color: CATEGORY_COLORS[i % CATEGORY_COLORS.length],
        }));

      const categorySalesData = Object.entries(categorySales)
        .sort(([, a], [, b]) => b - a)
        .map(([name, value], i) => ({
          name,
          value,
          color: CATEGORY_COLORS[i % CATEGORY_COLORS.length],
        }));

      const categoryViewsData = Object.entries(categoryViews)
        .sort(([, a], [, b]) => b - a)
        .map(([name, value], i) => ({
          name,
          value,
          color: CATEGORY_COLORS[i % CATEGORY_COLORS.length],
        }));

      // Build color pie data
      const colorData = Object.entries(colorCounts)
        .sort(([, a], [, b]) => b - a)
        .map(([name, value]) => ({
          name,
          value,
          hex: colorHexMap[name.toLowerCase()] || '#a3a3a3',
        }));

      // Build size bar data
      const sizeData = Object.entries(sizeCounts)
        .sort(([a], [b]) => (SIZE_ORDER[a] ?? 99) - (SIZE_ORDER[b] ?? 99))
        .map(([size, count]) => ({ size, count }));

      return { products: productRows, categoryData, categorySalesData, categoryViewsData, colorData, sizeData };
    },
    enabled: enabled && !!sellerProfileId,
    staleTime: 15 * 60 * 1000,
  });
}
