// Funções para calcular taxas do funil de vendas

import type { SellerAnalyticsPro } from '@hooks/analytics/use-seller-analytics-pro';
import type { FunnelRates } from '../../types/insights';

/**
 * Calcula as taxas de conversão de cada etapa do funil
 * Protegido contra divisão por zero e valores null/undefined
 * 
 * IMPORTANTE: cart_adds está em analytics.sales_funnel.cart_adds
 */
export function calculateFunnelRates(analytics: SellerAnalyticsPro): FunnelRates {
  const {
    store_views = 0,
    order_reviews = 0,
    sales_count = 0,
    sales_funnel
  } = analytics;

  // Usar product_views da loja (se disponível) para o funil, senão fallback para total
  const product_views_store = (analytics as any).product_views_store ?? analytics.product_views ?? 0;

  // cart_adds está dentro de sales_funnel
  const cart_adds = sales_funnel?.cart_adds || 0;

  // Proteção contra valores null/undefined e divisão por zero
  return {
    store_to_product: store_views > 0
      ? Math.round((product_views_store / store_views) * 10000) / 100  // 2 casas decimais
      : 0,
    product_to_cart: product_views_store > 0
      ? Math.round((cart_adds / product_views_store) * 10000) / 100
      : 0,
    cart_to_review: cart_adds > 0
      ? Math.round((order_reviews / cart_adds) * 10000) / 100
      : 0,
    review_to_sale: order_reviews > 0
      ? Math.round((sales_count / order_reviews) * 10000) / 100
      : 0,
    total_conversion: store_views > 0
      ? Math.round((sales_count / store_views) * 10000) / 100
      : 0,
  };
}
