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
import { generateProductInsights } from './generate-product-insights';
import { generateSegmentationInsights } from './generate-segmentation-insights';
// generateCouponInsights not called here — coupon data not available in this context
import { generateRatingInsights } from './generate-rating-insights';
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
    // OPTIMIZAÇÃO: Cachear resultado por período para evitar queries repetidas
    // Se houver erro, usar zeros (não quebrar geração de insights)
    let previousRates: FunnelRates;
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

    // 9. Gerar insights de produto (síncrono)
    const wishlistCounts = (analytics as any).wishlist_counts || {};
    const prevSalesPerProduct = (analytics as any).prev_sales_per_product || {};
    const productInsights = analytics.top_products?.length
      ? generateProductInsights(
          (analytics.top_products as Array<Record<string, unknown>>).map((p) => {
            const productId = String(p.product_id || p.id || '');
            return {
              id: productId,
              name: String(p.name || ''),
              views: Number(p.views || 0),
              sales: Number(p.sales || 0),
              favorites: Number(wishlistCounts[productId] || 0),
              conversionRate: Number(p.views) > 0 ? (Number(p.sales) / Number(p.views)) * 100 : 0,
              prevSales: Number(prevSalesPerProduct[productId] || 0),
              avgStoreConversion: analytics.sales_count > 0 && (analytics.store_views + analytics.product_views) > 0
                ? (analytics.sales_count / (analytics.store_views + analytics.product_views)) * 100
                : 0,
            };
          })
        )
      : [];

    // 10. Gerar insights de segmentação (síncrono)
    const atRiskCount = (analytics as any).at_risk_count || 0;
    const allTimeCustomerCount = (analytics as any).all_time_customer_count || 0;
    const segmentationInsights = generateSegmentationInsights({
      atRiskCount,
      loyalAndRecurringCount: analytics.repeat_customers_count || 0,
      totalCustomers: allTimeCustomerCount > 0 ? allTimeCustomerCount : (analytics.sales_count > 0 ? Math.max(analytics.repeat_customers_count, 1) : 0),
    });

    // 11. Gerar insights de avaliação (síncrono)
    const prevCustomerRating = (analytics as any).prev_customer_rating || 0;
    const ratingInsights = analytics.customer_rating != null
      ? generateRatingInsights({
          currentAvg: analytics.customer_rating,
          previousAvg: prevCustomerRating,
        })
      : [];

    // 12. Combinar todos os insights
    const allInsights = [
      ...funnelInsights,
      ...catalogInsights,
      ...compoundInsights,
      ...temporalInsights,
      ...productInsights,
      ...segmentationInsights,
      ...ratingInsights,
    ];
    
    // 10. Remover duplicados
    const uniqueInsights = removeDuplicateInsights(allInsights);
    
    // 11. Filtrar e priorizar (usa localStorage)
    return filterAndPrioritizeInsights(uniqueInsights);
    
  } catch (error) {
    console.error('Erro ao gerar insights:', error);
    return []; // Retornar array vazio em caso de erro (não quebrar a página)
  }
}
