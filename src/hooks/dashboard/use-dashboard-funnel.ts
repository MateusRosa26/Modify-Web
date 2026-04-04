import { useQuery } from '@tanstack/react-query';
import { supabase } from '@lib/supabase';
import { useSellerId } from './use-seller-id';
import {
  type DashboardPeriod,
  type BenchmarkLevel,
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
  /** Total product views from all sources (store + marketplace). Useful as KPI. */
  productViewsAll: number;
}

export function useDashboardFunnel(period: DashboardPeriod) {
  const { sellerProfileId } = useSellerId();

  return useQuery({
    queryKey: ['dashboard-funnel', sellerProfileId, period],
    queryFn: async (): Promise<DashboardFunnel> => {
      if (!sellerProfileId) throw new Error('No seller profile');

      const { startDate, endDate } = getDateRange(period);
      const start = startDate.toISOString().split('T')[0];
      const end = endDate.toISOString().split('T')[0];

      const { data, error } = await supabase
        .from('analytics_daily_metrics')
        .select('store_views, product_views, product_impressions, cart_adds, order_reviews, sales_count')
        .eq('seller_id', sellerProfileId)
        .gte('date', start)
        .lte('date', end);

      if (error) throw error;

      // Sum all daily values
      let storeViews = 0;
      let productViews = 0;
      let productImpressions = 0;
      let cartAdds = 0;
      let orderReviews = 0;
      let sales = 0;

      (data || []).forEach((row) => {
        storeViews += row.store_views || 0;
        productViews += row.product_views || 0;
        productImpressions += row.product_impressions || 0;
        cartAdds += row.cart_adds || 0;
        orderReviews += row.order_reviews || 0;
        sales += row.sales_count || 0;
      });

      // productViewsAll = product_impressions (all sources, equivalent to old productViewsAll)
      const productViewsAll = productImpressions;

      const maxValue = Math.max(productViewsAll, storeViews, 1); // largest stage = 100%

      // Rates between stages (6-step funnel)
      const allToStore = productViewsAll > 0 ? (storeViews / productViewsAll) * 100 : 0;
      const storeToProduct = storeViews > 0 ? (productViews / storeViews) * 100 : 0;
      const productToCart = productViews > 0 ? (cartAdds / productViews) * 100 : 0;
      const cartToCheckout = cartAdds > 0 ? (orderReviews / cartAdds) * 100 : 0;
      const checkoutToSale = orderReviews > 0 ? (sales / orderReviews) * 100 : 0;

      const stages: FunnelStage[] = [
        {
          label: 'Viram Produtos',
          value: productViewsAll,
          percentage: (productViewsAll / maxValue) * 100,
          color: FUNNEL_COLORS[0],
          benchmarkLevel: 'average' as BenchmarkLevel,
        },
        {
          label: 'Visitaram a Loja',
          value: storeViews,
          percentage: (storeViews / maxValue) * 100,
          color: FUNNEL_COLORS[1],
          benchmarkLevel: 'average' as BenchmarkLevel,
        },
        {
          label: 'Viram Produtos da Loja',
          value: productViews,
          percentage: (productViews / maxValue) * 100,
          color: FUNNEL_COLORS[2],
          benchmarkLevel: getBenchmarkLevel(storeToProduct, 'store_to_product'),
        },
        {
          label: 'Add ao Carrinho',
          value: cartAdds,
          percentage: (cartAdds / maxValue) * 100,
          color: FUNNEL_COLORS[3],
          benchmarkLevel: getBenchmarkLevel(productToCart, 'product_to_cart'),
        },
        {
          label: 'Revisaram Pedido',
          value: orderReviews,
          percentage: (orderReviews / maxValue) * 100,
          color: FUNNEL_COLORS[4],
          benchmarkLevel: getBenchmarkLevel(cartToCheckout, 'cart_to_checkout'),
        },
        {
          label: 'Compraram',
          value: sales,
          percentage: (sales / maxValue) * 100,
          color: FUNNEL_COLORS[5],
          benchmarkLevel: getBenchmarkLevel(checkoutToSale, 'checkout_to_sale'),
        },
      ];

      const rates: FunnelRate[] = [
        {
          label: `${allToStore.toFixed(1).replace('.', ',')}% visitaram a loja`,
          value: allToStore,
          benchmarkKey: 'product_view_to_store',
          benchmarkLevel: 'average' as BenchmarkLevel,
        },
        {
          label: `${storeToProduct.toFixed(1).replace('.', ',')}% viram produtos da loja`,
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

      return { stages, rates, productViewsAll };
    },
    enabled: !!sellerProfileId,
    staleTime: 5 * 60 * 1000,
  });
}
