import { useQuery } from '@tanstack/react-query';
import { supabase } from '@lib/supabase';
import { useSellerId } from './use-seller-id';
import {
  type DashboardPeriod,
  type BenchmarkLevel,
  SUCCESS_STATUSES,
  FUNNEL_COLORS,
  getBenchmarkLevel,
  getDateRange,
} from './constants';

export interface FunnelStage {
  label: string;
  value: number;
  percentage: number;
  color: string;
  benchmarkLevel: BenchmarkLevel;
}

export interface FunnelRate {
  label: string;
  value: number;
  benchmarkKey: string;
  benchmarkLevel: BenchmarkLevel;
}

export interface DashboardFunnel {
  stages: FunnelStage[];
  rates: FunnelRate[];
}

export function useDashboardFunnel(period: DashboardPeriod) {
  const { sellerId, sellerProfileId } = useSellerId();

  return useQuery({
    queryKey: ['dashboard-funnel', sellerProfileId, period],
    queryFn: async (): Promise<DashboardFunnel> => {
      if (!sellerProfileId || !sellerId) throw new Error('No seller profile');

      const { startDate, endDate } = getDateRange(period);
      const start = startDate.toISOString();
      const end = endDate.toISOString();

      // analytics_events use sellerId (auth uid), orders use sellerProfileId
      const [storeViewsRes, productViewsRes, cartAddsRes, orderReviewsRes, salesRes] =
        await Promise.all([
          supabase
            .from('analytics_events')
            .select('id', { count: 'exact', head: true })
            .eq('seller_id', sellerId)
            .eq('event_type', 'store_view')
            .gte('created_at', start)
            .lte('created_at', end),
          supabase
            .from('analytics_events')
            .select('id', { count: 'exact', head: true })
            .eq('seller_id', sellerId)
            .eq('event_type', 'product_view')
            .gte('created_at', start)
            .lte('created_at', end),
          supabase
            .from('analytics_events')
            .select('id', { count: 'exact', head: true })
            .eq('seller_id', sellerId)
            .eq('event_type', 'cart_add')
            .gte('created_at', start)
            .lte('created_at', end),
          supabase
            .from('analytics_events')
            .select('id', { count: 'exact', head: true })
            .eq('seller_id', sellerId)
            .eq('event_type', 'order_review')
            .gte('created_at', start)
            .lte('created_at', end),
          supabase
            .from('orders')
            .select('id', { count: 'exact', head: true })
            .eq('seller_id', sellerProfileId)
            .in('status', [...SUCCESS_STATUSES])
            .gte('created_at', start)
            .lte('created_at', end),
        ]);

      const storeViews = storeViewsRes.count || 0;
      const productViews = productViewsRes.count || 0;
      const cartAdds = cartAddsRes.count || 0;
      const orderReviews = orderReviewsRes.count || 0;
      const sales = salesRes.count || 0;

      const maxValue = Math.max(storeViews, productViews, 1); // largest stage = 100%

      // Rates between stages
      const storeToProduct = storeViews > 0 ? (productViews / storeViews) * 100 : 0;
      const productToCart = productViews > 0 ? (cartAdds / productViews) * 100 : 0;
      const cartToCheckout = cartAdds > 0 ? (orderReviews / cartAdds) * 100 : 0;
      const checkoutToSale = orderReviews > 0 ? (sales / orderReviews) * 100 : 0;

      const stages: FunnelStage[] = [
        {
          label: 'Visitas à Loja',
          value: storeViews,
          percentage: (storeViews / maxValue) * 100,
          color: FUNNEL_COLORS[0],
          benchmarkLevel: 'average' as BenchmarkLevel,
        },
        {
          label: 'Viram Produtos',
          value: productViews,
          percentage: (productViews / maxValue) * 100,
          color: FUNNEL_COLORS[1],
          benchmarkLevel: getBenchmarkLevel(storeToProduct, 'store_to_product'),
        },
        {
          label: 'Add ao Carrinho',
          value: cartAdds,
          percentage: (cartAdds / maxValue) * 100,
          color: FUNNEL_COLORS[2],
          benchmarkLevel: getBenchmarkLevel(productToCart, 'product_to_cart'),
        },
        {
          label: 'Revisaram Pedido',
          value: orderReviews,
          percentage: (orderReviews / maxValue) * 100,
          color: FUNNEL_COLORS[3],
          benchmarkLevel: getBenchmarkLevel(cartToCheckout, 'cart_to_checkout'),
        },
        {
          label: 'Compraram',
          value: sales,
          percentage: (sales / maxValue) * 100,
          color: FUNNEL_COLORS[4],
          benchmarkLevel: getBenchmarkLevel(checkoutToSale, 'checkout_to_sale'),
        },
      ];

      const rates: FunnelRate[] = [
        {
          label: `${storeToProduct.toFixed(1).replace('.', ',')}% visualizaram produtos`,
          value: storeToProduct,
          benchmarkKey: 'store_to_product',
          benchmarkLevel: getBenchmarkLevel(storeToProduct, 'store_to_product'),
        },
        {
          label: `${productToCart.toFixed(1).replace('.', ',')}% adicionaram ao carrinho`,
          value: productToCart,
          benchmarkKey: 'product_to_cart',
          benchmarkLevel: getBenchmarkLevel(productToCart, 'product_to_cart'),
        },
        {
          label: `${cartToCheckout.toFixed(1).replace('.', ',')}% revisaram o pedido`,
          value: cartToCheckout,
          benchmarkKey: 'cart_to_checkout',
          benchmarkLevel: getBenchmarkLevel(cartToCheckout, 'cart_to_checkout'),
        },
        {
          label: `${checkoutToSale.toFixed(1).replace('.', ',')}% compraram`,
          value: checkoutToSale,
          benchmarkKey: 'checkout_to_sale',
          benchmarkLevel: getBenchmarkLevel(checkoutToSale, 'checkout_to_sale'),
        },
      ];

      return { stages, rates };
    },
    enabled: !!sellerProfileId,
    staleTime: 5 * 60 * 1000,
  });
}
