// Geração de insights por etapa do funil

import type { Insight, FunnelRates, CatalogData } from '../../types/insights';
import type { SellerAnalyticsPro } from '@hooks/analytics/use-seller-analytics-pro';
import { FASHION_BR_BENCHMARKS } from './benchmarks';

/**
 * Gera insights para todas as etapas do funil
 */
export function generateFunnelInsights(
  rates: FunnelRates,
  previousRates: FunnelRates,
  analytics: SellerAnalyticsPro,
  catalogData?: CatalogData | null
): Insight[] {
  const insights: Insight[] = [];
  const now = new Date().toISOString();
  const expiresAt = new Date(Date.now() + 14 * 24 * 60 * 60 * 1000).toISOString();
  
  // 1. VISITAS → PRODUTOS VISUALIZADOS
  const storeToProductRate = rates.store_to_product;
  const storeToProductChange = previousRates.store_to_product > 0
    ? ((storeToProductRate - previousRates.store_to_product) / previousRates.store_to_product) * 100
    : 0;
  
  // Insight: Taxa abaixo de 2% (Crítico)
  if (storeToProductRate < FASHION_BR_BENCHMARKS.store_to_product.poor) {
    insights.push({
      id: 'low_store_to_product',
      type: 'critical',
      title: 'Baixa Exploração de Produtos',
      description: 'Poucos visitantes estão explorando seus produtos. Considere revisar as imagens de capa do seu catálogo ou reorganizar a ordem dos produtos para destacar os mais atrativos no início de cada seção.',
      trigger: `Taxa de visualização de produtos: ${storeToProductRate.toFixed(2)}%`,
      category: 'funnel',
      calculated_rate: storeToProductRate,
      benchmark: FASHION_BR_BENCHMARKS.store_to_product.poor,
      created_at: now,
      expires_at: expiresAt,
    });
  }

  // Insight: Queda >30% (Alerta)
  if (storeToProductChange < -30) {
    insights.push({
      id: 'drop_store_to_product',
      type: 'alert',
      title: 'Queda na Visualização de Produtos',
      description: 'A taxa de visualização de produtos caiu significativamente. Considere reorganizar suas seções ou atualizar as fotos de capa dos produtos em destaque.',
      trigger: `Queda de ${Math.abs(storeToProductChange).toFixed(1)}% em relação ao período anterior`,
      category: 'temporal',
      period_comparison: {
        current: storeToProductRate,
        previous: previousRates.store_to_product,
        change_percentage: storeToProductChange,
      },
      created_at: now,
      expires_at: expiresAt,
    });
  }
  
  // Insight: Taxa acima de 5% (Positivo)
  if (storeToProductRate > FASHION_BR_BENCHMARKS.store_to_product.good) {
    insights.push({
      id: 'high_store_to_product',
      type: 'positive',
      title: 'Excelente Exploração',
      description: 'Seu catálogo está atraindo bem a atenção dos visitantes. Bom momento para adicionar novos produtos ou criar novas seções.',
      trigger: `Taxa de visualização de produtos: ${storeToProductRate.toFixed(2)}%`,
      category: 'funnel',
      calculated_rate: storeToProductRate,
      benchmark: FASHION_BR_BENCHMARKS.store_to_product.good,
      created_at: now,
      expires_at: expiresAt,
    });
  }

  // Insight: Crescimento >30% (Positivo)
  if (storeToProductChange > 30) {
    insights.push({
      id: 'growth_store_to_product',
      type: 'positive',
      title: 'Aumento na Exploração',
      description: 'A exploração do seu catálogo aumentou. Identifique quais produtos estão gerando mais interesse e considere dar mais destaque a eles nas suas seções.',
      trigger: `Crescimento de ${storeToProductChange.toFixed(1)}% em relação ao período anterior`,
      category: 'temporal',
      period_comparison: {
        current: storeToProductRate,
        previous: previousRates.store_to_product,
        change_percentage: storeToProductChange,
      },
      created_at: now,
      expires_at: expiresAt,
    });
  }
  
  // 2. PRODUTOS → CARRINHO
  const productToCartRate = rates.product_to_cart;
  const productToCartChange = previousRates.product_to_cart > 0
    ? ((productToCartRate - previousRates.product_to_cart) / previousRates.product_to_cart) * 100
    : 0;
  
  // Insight: Taxa abaixo de 4% (Alerta)
  if (productToCartRate < FASHION_BR_BENCHMARKS.product_to_cart.poor) {
    insights.push({
      id: 'low_product_to_cart',
      type: 'alert',
      title: 'Baixa Adição ao Carrinho',
      description: 'Visitantes visualizam mas não adicionam ao carrinho. Revise as descrições, fotos e guia de medidas dos seus produtos. Fotos em mais ângulos e medidas detalhadas ajudam o cliente a decidir.',
      trigger: `Taxa de adição ao carrinho: ${productToCartRate.toFixed(2)}%`,
      category: 'funnel',
      calculated_rate: productToCartRate,
      benchmark: FASHION_BR_BENCHMARKS.product_to_cart.poor,
      created_at: now,
      expires_at: expiresAt,
    });
    
    // Insight: Taxa < 4% + mais de 50% sem Sistema de Qualidade (Alerta)
    if (catalogData) {
      const qualityPercentage = catalogData.totalProducts > 0
        ? (catalogData.productsWithoutQuality / catalogData.totalProducts) * 100
        : 0;
      
      if (qualityPercentage > 50) {
        insights.push({
          id: 'low_product_to_cart_no_quality',
          type: 'alert',
          title: 'Baixa Adição ao Carrinho + Sistema de Qualidade Incompleto',
          description: 'Você tem produtos sem o Sistema de Qualidade preenchido. Completar as especificações técnicas gera um selo de qualidade que aumenta a confiança do cliente na compra.',
          trigger: `Taxa de adição ao carrinho: ${productToCartRate.toFixed(2)}% | ${qualityPercentage.toFixed(1)}% dos produtos sem Sistema de Qualidade`,
          category: 'funnel',
          calculated_rate: productToCartRate,
          benchmark: FASHION_BR_BENCHMARKS.product_to_cart.poor,
          metadata: {
            qualityPercentage,
          },
          created_at: now,
          expires_at: expiresAt,
        });
      }
    }
    
    // Insight: Taxa < 4% + ticket médio > R$200 (Alerta)
    if (analytics.avg_ticket > 200) {
      insights.push({
        id: 'low_product_to_cart_high_ticket',
        type: 'alert',
        title: 'Baixa Adição ao Carrinho + Ticket Médio Alto',
        description: 'Com produtos de ticket mais alto, destaque a qualidade dos materiais completando o Sistema de Qualidade. Considere também criar cupons de desconto para incentivar a primeira compra.',
        trigger: `Taxa de adição ao carrinho: ${productToCartRate.toFixed(2)}% | Ticket médio: R$ ${analytics.avg_ticket.toFixed(2)}`,
        category: 'funnel',
        calculated_rate: productToCartRate,
        benchmark: FASHION_BR_BENCHMARKS.product_to_cart.poor,
        metadata: {
          avg_ticket: analytics.avg_ticket,
        },
        created_at: now,
        expires_at: expiresAt,
      });
    }
  }
  
  // Insight: Queda >25% (Alerta)
  if (productToCartChange < -25) {
    insights.push({
      id: 'drop_product_to_cart',
      type: 'alert',
      title: 'Queda na Adição ao Carrinho',
      description: 'Menos visitantes estão adicionando produtos ao carrinho. Revise se os preços estão competitivos e se as fotos e descrições estão completas.',
      trigger: `Queda de ${Math.abs(productToCartChange).toFixed(1)}% em relação ao período anterior`,
      category: 'temporal',
      period_comparison: {
        current: productToCartRate,
        previous: previousRates.product_to_cart,
        change_percentage: productToCartChange,
      },
      created_at: now,
      expires_at: expiresAt,
    });
  }
  
  // Insight: Taxa acima de 10% (Positivo)
  if (productToCartRate > FASHION_BR_BENCHMARKS.product_to_cart.good) {
    insights.push({
      id: 'high_product_to_cart',
      type: 'positive',
      title: 'Excelente Taxa de Interesse',
      description: 'Excelente taxa de interesse. Seus produtos estão convertendo bem a atenção em intenção de compra.',
      trigger: `Taxa de adição ao carrinho: ${productToCartRate.toFixed(2)}%`,
      category: 'funnel',
      calculated_rate: productToCartRate,
      benchmark: FASHION_BR_BENCHMARKS.product_to_cart.good,
      created_at: now,
      expires_at: expiresAt,
    });
  }
  
  // 3. CARRINHO → REVISÃO
  const cartToReviewRate = rates.cart_to_review;
  const cartToReviewChange = previousRates.cart_to_review > 0
    ? ((cartToReviewRate - previousRates.cart_to_review) / previousRates.cart_to_review) * 100
    : 0;
  
  // Insight: Taxa abaixo de 15% (Crítico)
  if (cartToReviewRate < FASHION_BR_BENCHMARKS.cart_to_checkout.poor) {
    insights.push({
      id: 'low_cart_to_review',
      type: 'critical',
      title: 'Alto Abandono de Carrinho',
      description: 'Muitos clientes abandonam o carrinho antes de finalizar. O frete pode estar pesando na decisão. Considere criar uma campanha de frete grátis para incentivar a conclusão da compra.',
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
      title: 'Abandono de Carrinho',
      description: 'Clientes estão abandonando o carrinho. Uma campanha de frete grátis ou cupom de desconto pode ajudar a converter mais vendas.',
      trigger: `Taxa de revisão de pedidos: ${cartToReviewRate.toFixed(2)}%`,
      category: 'funnel',
      calculated_rate: cartToReviewRate,
      benchmark: FASHION_BR_BENCHMARKS.cart_to_checkout.poor,
      action_url: '/vendedor/cupons',
      created_at: now,
      expires_at: expiresAt,
    });
  }
  
  // Insight: Queda >20% (Alerta)
  if (cartToReviewChange < -20) {
    insights.push({
      id: 'drop_cart_to_review',
      type: 'alert',
      title: 'Queda na Revisão de Pedidos',
      description: 'Menos clientes estão avançando do carrinho para a finalização. Uma campanha de frete grátis ou cupom de desconto pode ajudar a reverter essa tendência.',
      trigger: `Queda de ${Math.abs(cartToReviewChange).toFixed(1)}% em relação ao período anterior`,
      category: 'temporal',
      action_url: '/vendedor/cupons',
      period_comparison: {
        current: cartToReviewRate,
        previous: previousRates.cart_to_review,
        change_percentage: cartToReviewChange,
      },
      created_at: now,
      expires_at: expiresAt,
    });
  }
  
  // Insight: Taxa acima de 35% (Positivo)
  if (cartToReviewRate > FASHION_BR_BENCHMARKS.cart_to_checkout.good) {
    insights.push({
      id: 'high_cart_to_review',
      type: 'positive',
      title: 'Boa Conversão do Carrinho',
      description: 'Boa conversão do carrinho para revisão de pedido. Seus clientes estão confiantes para avançar na compra.',
      trigger: `Taxa de revisão de pedidos: ${cartToReviewRate.toFixed(2)}%`,
      category: 'funnel',
      calculated_rate: cartToReviewRate,
      benchmark: FASHION_BR_BENCHMARKS.cart_to_checkout.good,
      created_at: now,
      expires_at: expiresAt,
    });
  }
  
  // 4. REVISÃO → VENDA
  const reviewToSaleRate = rates.review_to_sale;
  const reviewToSaleChange = previousRates.review_to_sale > 0
    ? ((reviewToSaleRate - previousRates.review_to_sale) / previousRates.review_to_sale) * 100
    : 0;
  
  // Insight: Taxa abaixo de 30% (Crítico)
  if (reviewToSaleRate < FASHION_BR_BENCHMARKS.checkout_to_sale.poor) {
    insights.push({
      id: 'very_low_review_to_sale',
      type: 'critical',
      title: 'Taxa Crítica de Desistência',
      description: 'Taxa crítica de desistência na finalização. Avalie criar um cupom de desconto ou campanha de frete grátis para recuperar essas vendas.',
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
      title: 'Desistência na Finalização',
      description: 'Clientes estão desistindo na etapa final. O custo do frete pode ser o fator decisivo. Considere uma campanha de frete grátis para pedidos acima de determinado valor.',
      trigger: `Taxa de conclusão: ${reviewToSaleRate.toFixed(2)}%`,
      category: 'funnel',
      calculated_rate: reviewToSaleRate,
      benchmark: FASHION_BR_BENCHMARKS.checkout_to_sale.poor,
      action_url: '/vendedor/cupons',
      created_at: now,
      expires_at: expiresAt,
    });
  }
  
  // Insight: Queda >20% (Alerta)
  if (reviewToSaleChange < -20) {
    insights.push({
      id: 'drop_review_to_sale',
      type: 'alert',
      title: 'Queda na Conclusão de Pedidos',
      description: 'A conclusão de pedidos caiu em relação ao período anterior. Uma promoção ou campanha de frete grátis pode ajudar a recuperar o ritmo.',
      trigger: `Queda de ${Math.abs(reviewToSaleChange).toFixed(1)}% em relação ao período anterior`,
      category: 'temporal',
      action_url: '/vendedor/cupons',
      period_comparison: {
        current: reviewToSaleRate,
        previous: previousRates.review_to_sale,
        change_percentage: reviewToSaleChange,
      },
      created_at: now,
      expires_at: expiresAt,
    });
  }
  
  // Insight: Taxa acima de 60% (Positivo)
  if (reviewToSaleRate > FASHION_BR_BENCHMARKS.checkout_to_sale.good) {
    insights.push({
      id: 'high_review_to_sale',
      type: 'positive',
      title: 'Excelente Taxa de Conclusão',
      description: 'Excelente taxa de conclusão. Seus clientes estão finalizando as compras com confiança.',
      trigger: `Taxa de conclusão: ${reviewToSaleRate.toFixed(2)}%`,
      category: 'funnel',
      calculated_rate: reviewToSaleRate,
      benchmark: FASHION_BR_BENCHMARKS.checkout_to_sale.good,
      created_at: now,
      expires_at: expiresAt,
    });
  }
  
  // Insight: Taxa = 100% (Positivo)
  if (reviewToSaleRate === 100) {
    insights.push({
      id: 'perfect_review_to_sale',
      type: 'positive',
      title: 'Conversão Perfeita',
      description: 'Todos os clientes que iniciaram a finalização concluíram a compra. Ótimo sinal de que seu catálogo e preços estão bem calibrados.',
      trigger: `Taxa de conclusão: 100%`,
      category: 'funnel',
      calculated_rate: reviewToSaleRate,
      benchmark: FASHION_BR_BENCHMARKS.checkout_to_sale.good,
      created_at: now,
      expires_at: expiresAt,
    });
  }
  
  // 5. CONVERSÃO TOTAL
  const totalConversionRate = rates.total_conversion;
  const totalConversionChange = previousRates.total_conversion > 0
    ? ((totalConversionRate - previousRates.total_conversion) / previousRates.total_conversion) * 100
    : 0;
  
  // Insight: Taxa abaixo de 0.5% (Crítico)
  if (totalConversionRate < FASHION_BR_BENCHMARKS.total_conversion.poor) {
    insights.push({
      id: 'low_total_conversion',
      type: 'critical',
      title: 'Conversão Abaixo do Esperado',
      description: 'Conversão abaixo do esperado. Analise cada etapa do funil para identificar onde está o maior gargalo e foque nessa etapa primeiro.',
      trigger: `Conversão total: ${totalConversionRate.toFixed(2)}%`,
      category: 'funnel',
      calculated_rate: totalConversionRate,
      benchmark: FASHION_BR_BENCHMARKS.total_conversion.poor,
      created_at: now,
      expires_at: expiresAt,
    });
  }
  
  // Insight: Taxa acima de 3% (Positivo)
  if (totalConversionRate > FASHION_BR_BENCHMARKS.total_conversion.good) {
    insights.push({
      id: 'high_total_conversion',
      type: 'positive',
      title: 'Conversão Acima da Média',
      description: 'Conversão acima da média do mercado de moda. Continue monitorando para manter esse desempenho.',
      trigger: `Conversão total: ${totalConversionRate.toFixed(2)}%`,
      category: 'funnel',
      calculated_rate: totalConversionRate,
      benchmark: FASHION_BR_BENCHMARKS.total_conversion.good,
      created_at: now,
      expires_at: expiresAt,
    });
  }
  
  // Insight: Crescimento >50% (Positivo)
  if (totalConversionChange > 50) {
    insights.push({
      id: 'growth_total_conversion',
      type: 'positive',
      title: 'Aumento Expressivo na Conversão',
      description: 'Aumento expressivo na conversão. Identifique quais produtos tiveram melhor desempenho para replicar a estratégia.',
      trigger: `Crescimento de ${totalConversionChange.toFixed(1)}% em relação ao período anterior`,
      category: 'temporal',
      period_comparison: {
        current: totalConversionRate,
        previous: previousRates.total_conversion,
        change_percentage: totalConversionChange,
      },
      created_at: now,
      expires_at: expiresAt,
    });
  }
  
  return insights;
}
