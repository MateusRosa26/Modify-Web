// Geração de insights por etapa do funil

import type { Insight, FunnelRates } from '../../types/insights';
import { FASHION_BR_BENCHMARKS } from './benchmarks';

/**
 * Gera insights para todas as etapas do funil
 */
export function generateFunnelInsights(
  rates: FunnelRates,
  _previousRates?: FunnelRates,
  _analytics?: unknown,
  _catalogData?: unknown
): Insight[] {
  const insights: Insight[] = [];
  const now = new Date().toISOString();
  const expiresAt = new Date(Date.now() + 14 * 24 * 60 * 60 * 1000).toISOString();
  
  // 2. PRODUTOS → CARRINHO
  const productToCartRate = rates.product_to_cart;
  
  // Insight: Taxa abaixo de 4% (Alerta)
  if (productToCartRate < FASHION_BR_BENCHMARKS.product_to_cart.poor) {
    insights.push({
      id: 'low_product_to_cart',
      type: 'alert',
      title: 'Clientes Olham mas Não Adicionam',
      description: 'Seus produtos recebem visitas mas poucos vão para o carrinho. As 3 maiores barreiras em moda são: falta de foto em modelo, sem guia de medidas e descrição incompleta. Resolva uma por vez.',
      trigger: `Taxa de adição ao carrinho: ${productToCartRate.toFixed(2)}%`,
      category: 'funnel',
      calculated_rate: productToCartRate,
      benchmark: FASHION_BR_BENCHMARKS.product_to_cart.poor,
      created_at: now,
      expires_at: expiresAt,
    });
  }
  
  // 3. CARRINHO → REVISÃO
  const cartToReviewRate = rates.cart_to_review;
  
  // Insight: Taxa abaixo de 15% (Crítico)
  if (cartToReviewRate < FASHION_BR_BENCHMARKS.cart_to_checkout.poor) {
    insights.push({
      id: 'low_cart_to_review',
      type: 'critical',
      title: 'Carrinho Sendo Abandonado',
      description: 'A maioria dos carrinhos são abandonados. Na moda, os principais motivos são frete caro e insegurança com tamanho. Crie um cupom de frete grátis para pedidos acima do seu ticket médio.',
      trigger: `Taxa de revisão de pedidos: ${cartToReviewRate.toFixed(2)}%`,
      category: 'funnel',
      calculated_rate: cartToReviewRate,
      benchmark: FASHION_BR_BENCHMARKS.cart_to_checkout.poor,
      action_url: '/vendedor/cupons',
      created_at: now,
      expires_at: expiresAt,
    });
  }
  
  // Insight: Taxa entre 15% e 20% (Alerta)
  if (cartToReviewRate >= FASHION_BR_BENCHMARKS.cart_to_checkout.poor && cartToReviewRate < FASHION_BR_BENCHMARKS.cart_to_checkout.average) {
    insights.push({
      id: 'medium_cart_to_review',
      type: 'alert',
      title: 'Carrinho Sendo Abandonado',
      description: 'Clientes estão abandonando o carrinho. Na moda, os principais motivos são frete caro e insegurança com tamanho. Ofereça frete grátis ou um cupom de desconto para converter mais vendas.',
      trigger: `Taxa de revisão de pedidos: ${cartToReviewRate.toFixed(2)}%`,
      category: 'funnel',
      calculated_rate: cartToReviewRate,
      benchmark: FASHION_BR_BENCHMARKS.cart_to_checkout.poor,
      action_url: '/vendedor/cupons',
      created_at: now,
      expires_at: expiresAt,
    });
  }
  
  // 4. REVISÃO → VENDA
  const reviewToSaleRate = rates.review_to_sale;
  
  // Insight: Taxa abaixo de 30% (Crítico)
  if (reviewToSaleRate < FASHION_BR_BENCHMARKS.checkout_to_sale.poor) {
    insights.push({
      id: 'very_low_review_to_sale',
      type: 'critical',
      title: 'Desistência no Checkout',
      description: 'Clientes vão até a finalização mas desistem. Isso geralmente indica que o custo final (produto + frete) surpreendeu. Crie um cupom de desconto para primeira compra.',
      trigger: `Taxa de conclusão: ${reviewToSaleRate.toFixed(2)}%`,
      category: 'funnel',
      calculated_rate: reviewToSaleRate,
      benchmark: FASHION_BR_BENCHMARKS.checkout_to_sale.poor,
      action_url: '/vendedor/cupons',
      created_at: now,
      expires_at: expiresAt,
    });
  }
  // Insight: Taxa entre 30% e 40% (Alerta)
  else if (reviewToSaleRate < FASHION_BR_BENCHMARKS.checkout_to_sale.average) {
    insights.push({
      id: 'low_review_to_sale',
      type: 'alert',
      title: 'Desistência no Checkout',
      description: 'Clientes chegam até a finalização mas desistem. Isso geralmente indica que o custo final (produto + frete) surpreendeu. Ofereça frete grátis ou crie um cupom de desconto.',
      trigger: `Taxa de conclusão: ${reviewToSaleRate.toFixed(2)}%`,
      category: 'funnel',
      calculated_rate: reviewToSaleRate,
      benchmark: FASHION_BR_BENCHMARKS.checkout_to_sale.poor,
      action_url: '/vendedor/cupons',
      created_at: now,
      expires_at: expiresAt,
    });
  }
  
  // 5. CONVERSÃO TOTAL
  const totalConversionRate = rates.total_conversion;
  
  // Insight: Taxa acima de 3% (Positivo)
  if (totalConversionRate > FASHION_BR_BENCHMARKS.total_conversion.good) {
    insights.push({
      id: 'high_total_conversion',
      type: 'positive',
      title: 'Sua Loja Está Convertendo Bem',
      description: 'Sua conversão está acima do mercado de moda! Seu catálogo e preços estão calibrados. Agora invista em divulgar sua loja para atrair mais visitantes.',
      trigger: `Conversão total: ${totalConversionRate.toFixed(2)}%`,
      category: 'funnel',
      calculated_rate: totalConversionRate,
      benchmark: FASHION_BR_BENCHMARKS.total_conversion.good,
      created_at: now,
      expires_at: expiresAt,
    });
  }
  
  return insights;
}
