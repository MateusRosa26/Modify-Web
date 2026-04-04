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
  const { sellerProfileId } = useSellerId();

  return useQuery({
    queryKey: ['dashboard-products', sellerProfileId, period],
    queryFn: async (): Promise<DashboardProducts> => {
      if (!sellerProfileId) throw new Error('No seller profile');

      const { startDate, endDate, prevStartDate, prevEndDate } = getDateRange(period);
      const startDateStr = startDate.toISOString().split('T')[0];
      const endDateStr = endDate.toISOString().split('T')[0];
      const prevStartDateStr = prevStartDate.toISOString().split('T')[0];
      const prevEndDateStr = prevEndDate.toISOString().split('T')[0];

      // ISO timestamps for orders table (uses timestamptz)
      const start = startDate.toISOString();
      const end = endDate.toISOString();
      const prevStart = prevStartDate.toISOString();
      const prevEnd = prevEndDate.toISOString();

      // Fetch all data in parallel
      const [productsRes, currentOrdersRes, _prevOrdersRes, currentMetricsRes, prevMetricsRes, colorsRes] = await Promise.all([
        // All seller products
        supabase
          .from('products')
          .select('id, name, images, category_id, product_categories(name)')
          .eq('seller_id', sellerProfileId)
          .eq('status', 'ACTIVE'),
        // Current period orders with items (for color/size/category sales)
        supabase
          .from('orders')
          .select('id, total_amount, created_at, order_items(product_id, quantity, unit_price, selected_color, selected_size)')
          .eq('seller_id', sellerProfileId)
          .in('status', [...SUCCESS_STATUSES])
          .gte('created_at', start)
          .lte('created_at', end),
        // Previous period orders for category/color/size trend (not needed for product trend — metrics handles that)
        supabase
          .from('orders')
          .select('id, order_items(product_id, quantity)')
          .eq('seller_id', sellerProfileId)
          .in('status', [...SUCCESS_STATUSES])
          .gte('created_at', prevStart)
          .lte('created_at', prevEnd),
        // Current period product metrics
        supabase
          .from('analytics_product_metrics')
          .select('product_id, impressions, views, cart_adds, sales, revenue')
          .eq('seller_id', sellerProfileId)
          .gte('date', startDateStr)
          .lte('date', endDateStr),
        // Previous period product metrics (for trend)
        supabase
          .from('analytics_product_metrics')
          .select('product_id, sales')
          .eq('seller_id', sellerProfileId)
          .gte('date', prevStartDateStr)
          .lte('date', prevEndDateStr),
        // Standard colors for hex lookup
        supabase
          .from('standard_colors')
          .select('name, hex_code')
          .eq('is_active', true),
      ]);

      const products = productsRes.data || [];
      const currentOrders = currentOrdersRes.data || [];
      const standardColors = colorsRes.data || [];

      // Aggregate current metrics by product
      const metricsByProduct: Record<string, { impressions: number; views: number; cartAdds: number; sales: number; revenue: number }> = {};
      (currentMetricsRes.data || []).forEach(row => {
        const pid = row.product_id;
        if (!metricsByProduct[pid]) metricsByProduct[pid] = { impressions: 0, views: 0, cartAdds: 0, sales: 0, revenue: 0 };
        metricsByProduct[pid].impressions += row.impressions || 0;
        metricsByProduct[pid].views += row.views || 0;
        metricsByProduct[pid].cartAdds += row.cart_adds || 0;
        metricsByProduct[pid].sales += row.sales || 0;
        metricsByProduct[pid].revenue += Number(row.revenue) || 0;
      });

      // Aggregate previous period sales by product (for trend)
      const prevSalesByProduct: Record<string, number> = {};
      (prevMetricsRes.data || []).forEach(row => {
        const pid = row.product_id;
        prevSalesByProduct[pid] = (prevSalesByProduct[pid] || 0) + (row.sales || 0);
      });

      // Build color hex map
      const colorHexMap: Record<string, string> = {};
      standardColors.forEach((c) => {
        colorHexMap[c.name?.toLowerCase() || ''] = c.hex_code || '#a3a3a3';
      });

      // Build product-to-category map for order item lookups
      const productCategoryMap: Record<string, string> = {};
      products.forEach((p) => {
        const cat = p.product_categories as { name?: string } | null;
        if (cat?.name) productCategoryMap[p.id] = cat.name;
      });

      // Aggregate color, size, and category sales from order items
      const colorCounts: Record<string, number> = {};
      const sizeCounts: Record<string, number> = {};
      const categorySales: Record<string, number> = {};

      currentOrders.forEach((order) => {
        const items = Array.isArray(order.order_items) ? order.order_items : [];
        items.forEach((item: OrderItem) => {
          if (!item.product_id) return;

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

      // Category aggregation maps
      const categoryRevenue: Record<string, number> = {};
      const categoryViews: Record<string, number> = {};

      // Build product rows
      const productRows: ProductRow[] = products.map((p) => {
        const m = metricsByProduct[p.id] || { impressions: 0, views: 0, cartAdds: 0, sales: 0, revenue: 0 };
        const prevSales = prevSalesByProduct[p.id] || 0;
        const conversionRate = m.views > 0 ? (m.sales / m.views) * 100 : 0;

        // Trend calculation
        let trend: 'up' | 'stable' | 'down' = 'stable';
        if (prevSales > 0) {
          const change = ((m.sales - prevSales) / prevSales) * 100;
          if (change > 15) trend = 'up';
          else if (change < -15) trend = 'down';
        } else if (m.sales > 0) {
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
        if (categoryName && m.revenue > 0) {
          categoryRevenue[categoryName] = (categoryRevenue[categoryName] || 0) + m.revenue;
        }

        // Aggregate category views
        if (categoryName && m.views > 0) {
          categoryViews[categoryName] = (categoryViews[categoryName] || 0) + m.views;
        }

        return {
          id: p.id,
          name: p.name,
          imageUrl,
          impressions: m.impressions,
          views: m.views,
          cartAdds: m.cartAdds,
          sales: m.sales,
          revenue: m.revenue,
          conversionRate,
          trend,
          categoryName,
        };
      });

      // Sort by revenue desc
      productRows.sort((a, b) => b.revenue - a.revenue);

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
