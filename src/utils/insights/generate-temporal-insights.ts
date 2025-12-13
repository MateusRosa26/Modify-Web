// Geração de insights de variação temporal

import type { Insight, FunnelRates } from '@types/insights';
import type { SellerAnalyticsPro } from '@hooks/analytics/use-seller-analytics-pro';

/**
 * Gera insights baseados em variação temporal (comparação com período anterior)
 */
export function generateTemporalInsights(
  analytics: SellerAnalyticsPro,
  previousRates: FunnelRates,
  currentRates: FunnelRates
): Insight[] {
  const insights: Insight[] = [];
  const now = new Date().toISOString();
  const expiresAt = new Date(Date.now() + 14 * 24 * 60 * 60 * 1000).toISOString();
  
  const { current_period, previous_period } = analytics.period_comparison;
  
  // Calcular variações
  const visitChange = previous_period.store_views > 0
    ? ((current_period.store_views - previous_period.store_views) / previous_period.store_views) * 100
    : 0;
  
  const salesChange = previous_period.sales_count > 0
    ? ((current_period.sales_count - previous_period.sales_count) / previous_period.sales_count) * 100
    : 0;
  
  const productViewsChange = previous_period.product_views > 0
    ? ((current_period.product_views - previous_period.product_views) / previous_period.product_views) * 100
    : 0;
  
  // Insight: Visitas caiu >40% (Crítico)
  if (visitChange < -40) {
    insights.push({
      id: 'drop_visits',
      type: 'critical',
      title: 'Queda Significativa nas Visitas',
      description: 'Queda significativa nas visitas à sua loja. Compartilhe o link da sua loja nas suas redes e com seus clientes para atrair mais visitantes.',
      trigger: `Queda de ${Math.abs(visitChange).toFixed(1)}% nas visitas`,
      category: 'temporal',
      period_comparison: {
        current: current_period.store_views,
        previous: previous_period.store_views,
        change_percentage: visitChange,
      },
      created_at: now,
      expires_at: expiresAt,
    });
  }
  
  // Insight: Produtos visualizados caiu >30% com visitas estáveis
  const visitsStable = visitChange >= -15 && visitChange <= 15;
  if (productViewsChange < -30 && visitsStable) {
    insights.push({
      id: 'drop_product_views_stable_visits',
      type: 'alert',
      title: 'Visitantes Não Exploram Produtos',
      description: 'Visitantes estão chegando mas não explorando seus produtos. Reorganize suas seções e destaque produtos diferentes no início do catálogo.',
      trigger: `Queda de ${Math.abs(productViewsChange).toFixed(1)}% na visualização de produtos com visitas estáveis`,
      category: 'temporal',
      period_comparison: {
        current: current_period.product_views,
        previous: previous_period.product_views,
        change_percentage: productViewsChange,
      },
      metadata: {
        visits_change: visitChange,
        visits_stable: visitsStable,
      },
      created_at: now,
      expires_at: expiresAt,
    });
  }
  
  // Insight: Vendas caiu >50% com tráfego estável
  if (salesChange < -50 && visitsStable) {
    insights.push({
      id: 'drop_sales_stable_traffic',
      type: 'critical',
      title: 'Queda nas Vendas com Tráfego Estável',
      description: 'Queda nas vendas mesmo com visitantes chegando. Revise seus preços, crie cupons de desconto ou uma campanha de frete grátis.',
      trigger: `Queda de ${Math.abs(salesChange).toFixed(1)}% nas vendas com tráfego estável`,
      category: 'temporal',
      period_comparison: {
        current: current_period.sales_count,
        previous: previous_period.sales_count,
        change_percentage: salesChange,
      },
      metadata: {
        visits_change: visitChange,
        visits_stable: visitsStable,
      },
      created_at: now,
      expires_at: expiresAt,
    });
  }
  
  // Insight: Visitas subiu >100% (Positivo)
  if (visitChange > 100) {
    insights.push({
      id: 'growth_visits',
      type: 'positive',
      title: 'Visitas Dobraram!',
      description: 'Suas visitas dobraram! Aproveite o momento para garantir que seu catálogo está completo, com fotos de qualidade e Sistema de Qualidade preenchido.',
      trigger: `Crescimento de ${visitChange.toFixed(1)}% nas visitas`,
      category: 'temporal',
      period_comparison: {
        current: current_period.store_views,
        previous: previous_period.store_views,
        change_percentage: visitChange,
      },
      created_at: now,
      expires_at: expiresAt,
    });
  }
  
  // Insight: Vendas subiu >50% (Positivo)
  if (salesChange > 50) {
    insights.push({
      id: 'growth_sales',
      type: 'positive',
      title: 'Crescimento Expressivo nas Vendas',
      description: 'Crescimento expressivo nas vendas. Fique atento ao estoque dos produtos mais vendidos e ao tempo de resposta das mensagens dos clientes.',
      trigger: `Crescimento de ${salesChange.toFixed(1)}% nas vendas`,
      category: 'temporal',
      period_comparison: {
        current: current_period.sales_count,
        previous: previous_period.sales_count,
        change_percentage: salesChange,
      },
      created_at: now,
      expires_at: expiresAt,
    });
  }
  
  return insights;
}
