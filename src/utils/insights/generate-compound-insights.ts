// Geração de insights compostos (cruzamento de métricas)

import type { Insight, FunnelRates } from '../../types/insights';
import { FASHION_BR_BENCHMARKS } from './benchmarks';

/**
 * Gera insights compostos baseados em cruzamento de múltiplas métricas
 */
export function generateCompoundInsights(
  rates: FunnelRates
): Insight[] {
  const insights: Insight[] = [];
  const now = new Date().toISOString();
  const expiresAt = new Date(Date.now() + 14 * 24 * 60 * 60 * 1000).toISOString();
  
  // Insight: Todas as taxas acima do benchmark (Positivo)
  // Usar valores "good" dos benchmarks (mais rigoroso = mais significativo)
  const allAboveBenchmark =
    rates.store_to_product > FASHION_BR_BENCHMARKS.store_to_product.good &&
    rates.product_to_cart > FASHION_BR_BENCHMARKS.product_to_cart.good &&
    rates.cart_to_review > FASHION_BR_BENCHMARKS.cart_to_checkout.good &&
    rates.review_to_sale > FASHION_BR_BENCHMARKS.checkout_to_sale.good &&
    rates.total_conversion > FASHION_BR_BENCHMARKS.total_conversion.good;
  
  if (allAboveBenchmark) {
    insights.push({
      id: 'healthy_funnel',
      type: 'positive',
      title: 'Funil de Vendas Saudável',
      description: 'Todas as etapas do seu funil estão acima da média! Seu foco agora deve ser atrair mais visitantes para escalar suas vendas.',
      trigger: `Todas as taxas acima do benchmark máximo`,
      category: 'compound',
      metadata: {
        store_to_product_rate: rates.store_to_product,
        product_to_cart_rate: rates.product_to_cart,
        cart_to_review_rate: rates.cart_to_review,
        review_to_sale_rate: rates.review_to_sale,
        total_conversion_rate: rates.total_conversion,
      },
      created_at: now,
      expires_at: expiresAt,
    });
  }
  
  return insights;
}
