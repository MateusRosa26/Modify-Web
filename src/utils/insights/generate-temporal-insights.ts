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
  
  // Calcular variações com tratamento para período anterior = 0
  const visitChange = previous_period.store_views > 0
    ? ((current_period.store_views - previous_period.store_views) / previous_period.store_views) * 100
    : current_period.store_views > 0
      ? Infinity // Crescimento infinito (primeira vez com dados)
      : 0; // Sem dados em ambos os períodos
  
  const salesChange = previous_period.sales_count > 0
    ? ((current_period.sales_count - previous_period.sales_count) / previous_period.sales_count) * 100
    : current_period.sales_count > 0
      ? Infinity // Crescimento infinito (primeira vez com dados)
      : 0; // Sem dados em ambos os períodos
  
  const productViewsChange = previous_period.product_views > 0
    ? ((current_period.product_views - previous_period.product_views) / previous_period.product_views) * 100
    : current_period.product_views > 0
      ? Infinity // Crescimento infinito (primeira vez com dados)
      : 0; // Sem dados em ambos os períodos
  
  // Insight: Visitas caiu >40% (Crítico) - Só gerar se período anterior tinha dados
  if (previous_period.store_views > 0 && visitChange < -40) {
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
        change_percentage: visitChange === Infinity ? 100 : visitChange,
      },
      created_at: now,
      expires_at: expiresAt,
    });
  }
  
  // Insight: Produtos visualizados caiu >30% com visitas estáveis
  // Só gerar se período anterior tinha dados
  const visitsStable = visitChange >= -15 && visitChange <= 15 && visitChange !== Infinity;
  if (previous_period.product_views > 0 && productViewsChange < -30 && visitsStable) {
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
        change_percentage: productViewsChange === Infinity ? 100 : productViewsChange,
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
  // Só gerar se período anterior tinha dados
  if (previous_period.sales_count > 0 && salesChange < -50 && visitsStable) {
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
        change_percentage: salesChange === Infinity ? 100 : salesChange,
      },
      metadata: {
        visits_change: visitChange,
        visits_stable: visitsStable,
      },
      created_at: now,
      expires_at: expiresAt,
    });
  }
  
  // Insight: Visitas subiu >100% OU primeira vez com dados (Positivo)
  if (visitChange === Infinity || visitChange > 100) {
    insights.push({
      id: 'growth_visits',
      type: 'positive',
      title: visitChange === Infinity ? 'Primeiras Visitas!' : 'Visitas Dobraram!',
      description: visitChange === Infinity
        ? 'Suas primeiras visitas! Aproveite o momento para garantir que seu catálogo está completo, com fotos de qualidade e Sistema de Qualidade preenchido.'
        : 'Suas visitas dobraram! Aproveite o momento para garantir que seu catálogo está completo, com fotos de qualidade e Sistema de Qualidade preenchido.',
      trigger: visitChange === Infinity
        ? 'Primeiras visitas registradas'
        : `Crescimento de ${visitChange.toFixed(1)}% nas visitas`,
      category: 'temporal',
      period_comparison: {
        current: current_period.store_views,
        previous: previous_period.store_views,
        change_percentage: visitChange === Infinity ? 100 : visitChange,
      },
      created_at: now,
      expires_at: expiresAt,
    });
  }
  
  // Insight: Vendas subiu >50% OU primeira vez com dados (Positivo)
  if (salesChange === Infinity || salesChange > 50) {
    insights.push({
      id: 'growth_sales',
      type: 'positive',
      title: salesChange === Infinity ? 'Primeiras Vendas!' : 'Crescimento Expressivo nas Vendas',
      description: salesChange === Infinity
        ? 'Suas primeiras vendas! Fique atento ao estoque dos produtos mais vendidos e ao tempo de resposta das mensagens dos clientes.'
        : 'Crescimento expressivo nas vendas. Fique atento ao estoque dos produtos mais vendidos e ao tempo de resposta das mensagens dos clientes.',
      trigger: salesChange === Infinity
        ? 'Primeiras vendas registradas'
        : `Crescimento de ${salesChange.toFixed(1)}% nas vendas`,
      category: 'temporal',
      period_comparison: {
        current: current_period.sales_count,
        previous: previous_period.sales_count,
        change_percentage: salesChange === Infinity ? 100 : salesChange,
      },
      created_at: now,
      expires_at: expiresAt,
    });
  }
  
  return insights;
}
