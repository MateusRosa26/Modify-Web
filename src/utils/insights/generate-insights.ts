// Função principal para gerar todos os insights

import type { Insight, Period, FunnelRates, CatalogData } from '../../types/insights';
import type { SellerAnalyticsPro } from '@hooks/analytics/use-seller-analytics-pro';
import { calculateFunnelRates } from './funnel-rates';
import { calculatePreviousPeriodRates } from './previous-period';
import { getCatalogData } from './catalog-data';
import { generateFunnelInsights } from './generate-funnel-insights';
import { generateCatalogInsights } from './generate-catalog-insights';
import { generateCompoundInsights } from './generate-compound-insights';
import { generateTemporalInsights } from './generate-temporal-insights';
import { filterAndPrioritizeInsights, removeDuplicateInsights } from './prioritize';

/**
 * Valida se os dados de analytics são suficientes para gerar insights
 */
function validateAnalyticsData(analytics: SellerAnalyticsPro): boolean {
  // Verificar se analytics existe
  if (!analytics) {
    console.warn('Analytics é null ou undefined');
    return false;
  }
  
  // Verificar se tem dados mínimos
  if (analytics.store_views < 50) {
    console.warn('Store views insuficientes:', analytics.store_views);
    return false;
  }
  
  // Verificar se métricas essenciais existem
  if (typeof analytics.product_views !== 'number') {
    console.warn('product_views não é número:', analytics.product_views);
    return false;
  }
  
  // cart_adds está em sales_funnel.cart_adds
  if (!analytics.sales_funnel || typeof analytics.sales_funnel.cart_adds !== 'number') {
    console.warn('cart_adds não encontrado em sales_funnel:', analytics.sales_funnel);
    return false;
  }
  
  if (typeof analytics.order_reviews !== 'number') {
    console.warn('order_reviews não é número:', analytics.order_reviews);
    return false;
  }
  
  if (typeof analytics.sales_count !== 'number') {
    console.warn('sales_count não é número:', analytics.sales_count);
    return false;
  }
  
  return true;
}

/**
 * Função principal para gerar insights
 * OTIMIZAÇÃO: Esta função deve ser executada de forma assíncrona e não bloquear a UI
 */
export async function generateInsights(
  analytics: SellerAnalyticsPro,
  period: Period,
  sellerId: string
): Promise<Insight[]> {
  try {
    // 1. Validação inicial - evitar processamento desnecessário
    if (!validateAnalyticsData(analytics)) {
      console.warn('Dados de analytics inválidos ou insuficientes');
      return [];
    }
    
    // 2. Calcular taxas do funil (síncrono, rápido)
    const rates = calculateFunnelRates(analytics);
    
    // 3. Calcular taxas do período anterior (assíncrono - pode ser cacheado)
    // Verificar se estamos usando dados mockados (produtos com IDs mock-*)
    const isUsingMockData = analytics.all_products?.some(p => p.product_id?.startsWith('mock-')) || false;
    
    let previousRates: FunnelRates;
    if (isUsingMockData) {
      // Para dados mockados, simular período anterior com valores ligeiramente menores (15-20% menor)
      const currentRates = calculateFunnelRates(analytics);
      previousRates = {
        store_to_product: Math.max(0.1, currentRates.store_to_product * 0.85), // 15% menor
        product_to_cart: Math.max(1, currentRates.product_to_cart * 0.90), // 10% menor
        cart_to_review: Math.max(1, currentRates.cart_to_review * 0.95), // 5% menor
        review_to_sale: Math.max(1, currentRates.review_to_sale * 0.90), // 10% menor
        total_conversion: Math.max(0.1, currentRates.total_conversion * 0.85), // 15% menor
      };
    } else {
      // OPTIMIZAÇÃO: Cachear resultado por período para evitar queries repetidas
      // Se houver erro, usar zeros (não quebrar geração de insights)
      try {
        previousRates = await calculatePreviousPeriodRates(
          sellerId,
          period
        );
      } catch (error) {
        console.warn('Erro ao calcular período anterior, usando zeros:', error);
        previousRates = {
          store_to_product: 0,
          product_to_cart: 0,
          cart_to_review: 0,
          review_to_sale: 0,
          total_conversion: 0,
        };
      }
    }
    
    // 4. Verificar dados de catálogo (assíncrono - pode ser cacheado)
    // OPTIMIZAÇÃO: Cachear por sellerId, invalidar apenas quando produtos mudarem
    // Se houver erro, continuar sem dados de catálogo (não quebrar geração)
    let catalogData: CatalogData | null = null;
    try {
      catalogData = await getCatalogData(analytics);
    } catch (error) {
      console.warn('Erro ao buscar dados de catálogo, continuando sem eles:', error);
      // Continuar sem dados de catálogo - alguns insights ainda podem ser gerados
    }
    
    // 5. Gerar insights por etapa do funil (síncrono)
    const funnelInsights = generateFunnelInsights(rates, previousRates, analytics, catalogData);
    
    // 6. Gerar insights de catálogo (síncrono, usa dados já buscados)
    const catalogInsights = catalogData 
      ? generateCatalogInsights(catalogData)
      : [];
    
    // 7. Gerar insights compostos (síncrono)
    const compoundInsights = generateCompoundInsights(rates);
    
    // 8. Gerar insights de variação temporal (síncrono, usa dados já calculados)
    const temporalInsights = generateTemporalInsights(analytics);
    
    // 9. Combinar todos os insights
    const allInsights = [
      ...funnelInsights,
      ...catalogInsights,
      ...compoundInsights,
      ...temporalInsights,
    ];
    
    console.log('🔍 DEBUG INSIGHTS:', {
      funnel: funnelInsights.length,
      catalog: catalogInsights.length,
      compound: compoundInsights.length,
      temporal: temporalInsights.length,
      total: allInsights.length,
      insightIds: allInsights.map(i => i.id)
    });
    
    // 10. Remover duplicados
    const uniqueInsights = removeDuplicateInsights(allInsights);
    console.log('🔍 DEBUG APÓS REMOVER DUPLICADOS:', {
      unique: uniqueInsights.length,
      insightIds: uniqueInsights.map(i => i.id)
    });
    
    // 11. Filtrar e priorizar (usa localStorage)
    const finalInsights = filterAndPrioritizeInsights(uniqueInsights);
    console.log('🔍 DEBUG INSIGHTS FINAIS:', {
      final: finalInsights.length,
      insightIds: finalInsights.map(i => i.id)
    });
    
    return finalInsights;
    
  } catch (error) {
    console.error('Erro ao gerar insights:', error);
    return []; // Retornar array vazio em caso de erro (não quebrar a página)
  }
}
