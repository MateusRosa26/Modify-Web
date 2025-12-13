// Geração de insights compostos (cruzamento de métricas)

import type { Insight, FunnelRates } from '@types/insights';
import type { SellerAnalyticsPro } from '@hooks/analytics/use-seller-analytics-pro';

/**
 * Gera insights compostos baseados em cruzamento de múltiplas métricas
 */
export function generateCompoundInsights(
  rates: FunnelRates,
  analytics: SellerAnalyticsPro
): Insight[] {
  const insights: Insight[] = [];
  const now = new Date().toISOString();
  const expiresAt = new Date(Date.now() + 14 * 24 * 60 * 60 * 1000).toISOString();
  
  // Insight: Alta visualização + Baixa adição ao carrinho
  if (rates.store_to_product > 5 && rates.product_to_cart < 4) {
    insights.push({
      id: 'high_views_low_cart',
      type: 'critical',
      title: 'Produtos Atraem mas Não Convertem',
      description: 'Seus produtos atraem atenção mas não convencem a compra. Foque em: melhores fotos, guia de medidas detalhado e preencha o Sistema de Qualidade.',
      trigger: `Taxa de visualização: ${rates.store_to_product.toFixed(2)}% | Taxa de adição ao carrinho: ${rates.product_to_cart.toFixed(2)}%`,
      category: 'compound',
      metadata: {
        store_to_product_rate: rates.store_to_product,
        product_to_cart_rate: rates.product_to_cart,
      },
      created_at: now,
      expires_at: expiresAt,
    });
  }
  
  // Insight: Alta adição ao carrinho + Baixa revisão
  if (rates.product_to_cart > 7 && rates.cart_to_review < 20) {
    insights.push({
      id: 'high_cart_low_review',
      type: 'critical',
      title: 'Carrinho Abandonado',
      description: 'Clientes se interessam mas abandonam o carrinho. O frete pode estar pesando. Considere uma campanha de frete grátis.',
      trigger: `Taxa de adição ao carrinho: ${rates.product_to_cart.toFixed(2)}% | Taxa de revisão: ${rates.cart_to_review.toFixed(2)}%`,
      category: 'compound',
      metadata: {
        product_to_cart_rate: rates.product_to_cart,
        cart_to_review_rate: rates.cart_to_review,
      },
      created_at: now,
      expires_at: expiresAt,
    });
  }
  
  // Insight: Alta revisão + Baixa conclusão
  if (rates.cart_to_review > 30 && rates.review_to_sale < 40) {
    insights.push({
      id: 'high_review_low_sale',
      type: 'critical',
      title: 'Desistência na Finalização',
      description: 'Clientes chegam até a finalização mas desistem. Uma campanha de frete grátis ou cupom de desconto pode fazer a diferença.',
      trigger: `Taxa de revisão: ${rates.cart_to_review.toFixed(2)}% | Taxa de conclusão: ${rates.review_to_sale.toFixed(2)}%`,
      category: 'compound',
      metadata: {
        cart_to_review_rate: rates.cart_to_review,
        review_to_sale_rate: rates.review_to_sale,
      },
      created_at: now,
      expires_at: expiresAt,
    });
  }
  
  // Insight: Todas as taxas acima do benchmark (Positivo)
  // Usar valores MAX dos benchmarks (mais rigoroso = mais significativo)
  const BENCHMARKS = {
    store_to_product: { min: 3, max: 5 },
    product_to_cart: { min: 7, max: 8 },
    cart_to_review: { min: 22, max: 30 },
    review_to_sale: { min: 45, max: 55 },
    total_conversion: { min: 2, max: 3.5 },
  };
  
  const allAboveBenchmark = 
    rates.store_to_product > BENCHMARKS.store_to_product.max &&
    rates.product_to_cart > BENCHMARKS.product_to_cart.max &&
    rates.cart_to_review > BENCHMARKS.cart_to_review.max &&
    rates.review_to_sale > BENCHMARKS.review_to_sale.max &&
    rates.total_conversion > BENCHMARKS.total_conversion.max;
  
  if (allAboveBenchmark) {
    insights.push({
      id: 'healthy_funnel',
      type: 'positive',
      title: 'Funil Saudável',
      description: 'Seu funil está saudável. Foque em atrair mais visitantes para escalar suas vendas.',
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
