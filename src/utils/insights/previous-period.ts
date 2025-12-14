// Funções para calcular taxas do período anterior

import { supabase } from '@lib/supabase';
import type { Period, FunnelRates } from '@types/insights';
import { calculateFunnelRates } from './funnel-rates';

/**
 * Calcula as taxas do funil para o período anterior
 * IMPORTANTE: period_comparison não inclui cart_adds nem order_reviews
 * Precisamos calcular separadamente buscando analytics_daily_metrics
 * 
 * OTIMIZAÇÃO: Usar cache em memória (React Query) para evitar queries repetidas
 */
export async function calculatePreviousPeriodRates(
  sellerId: string,
  period: Period,
  periodComparison?: {
    current_period: any;
    previous_period: any;
  }
): Promise<FunnelRates> {
  const days = period === '7d' ? 7 : period === '30d' ? 30 : period === '60d' ? 60 : 90;
  
  // Calcular datas do período anterior
  const previousEndDate = new Date();
  previousEndDate.setDate(previousEndDate.getDate() - days);
  previousEndDate.setHours(23, 59, 59, 999);
  
  const previousStartDate = new Date(previousEndDate);
  previousStartDate.setDate(previousStartDate.getDate() - days);
  previousStartDate.setHours(0, 0, 0, 0);
  
  try {
    // Formatar datas corretamente (YYYY-MM-DD)
    const startDateStr = previousStartDate.toISOString().split('T')[0];
    const endDateStr = previousEndDate.toISOString().split('T')[0];
    
    // Buscar métricas do período anterior
    // IMPORTANTE: Não buscar product_id - essa coluna não existe em analytics_daily_metrics
    const { data: previousMetrics, error } = await supabase
      .from('analytics_daily_metrics')
      .select('cart_adds, order_reviews, product_views, store_views, sales_count, date')
      .eq('seller_id', sellerId)
      .gte('date', startDateStr)
      .lte('date', endDateStr)
      .order('date', { ascending: true });
    
    if (error) {
      console.error('Erro ao buscar período anterior:', error);
      console.error('Detalhes:', {
        sellerId,
        period,
        startDate: startDateStr,
        endDate: endDateStr,
        errorMessage: error.message,
        errorCode: error.code
      });
      // Retornar zeros em caso de erro (não quebrar a geração de insights)
      return {
        store_to_product: 0,
        product_to_cart: 0,
        cart_to_review: 0,
        review_to_sale: 0,
        total_conversion: 0,
      };
    }
    
    // Agregar métricas com proteção contra null/undefined
    const previous = (previousMetrics || []).reduce((acc, day) => ({
      store_views: acc.store_views + (day.store_views || 0),
      product_views: acc.product_views + (day.product_views || 0),
      cart_adds: acc.cart_adds + (day.cart_adds || 0),
      order_reviews: acc.order_reviews + (day.order_reviews || 0),
      sales_count: acc.sales_count + (day.sales_count || 0),
    }), {
      store_views: 0,
      product_views: 0,
      cart_adds: 0,
      order_reviews: 0,
      sales_count: 0,
    });
    
    // Calcular taxas
    // IMPORTANTE: cart_adds deve estar em sales_funnel.cart_adds
    return calculateFunnelRates({
      store_views: previous.store_views,
      product_views: previous.product_views,
      order_reviews: previous.order_reviews,
      sales_count: previous.sales_count,
      sales_funnel: {
        cart_adds: previous.cart_adds,
        store_views: previous.store_views,
        product_views: previous.product_views,
        order_reviews: previous.order_reviews,
        sales_completed: previous.sales_count,
        funnel_percentages: {
          store_to_product: 0,
          product_to_cart: 0,
          cart_to_review: 0,
          review_to_sale: 0,
        },
      },
    } as any);
    
  } catch (error) {
    console.error('Erro ao calcular período anterior:', error);
    // Retornar zeros em caso de erro
    return {
      store_to_product: 0,
      product_to_cart: 0,
      cart_to_review: 0,
      review_to_sale: 0,
      total_conversion: 0,
    };
  }
}
