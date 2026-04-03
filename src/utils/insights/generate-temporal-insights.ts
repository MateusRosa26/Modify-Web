// Geração de insights de variação temporal

import type { Insight } from '../../types/insights';
import type { SellerAnalyticsPro } from '@hooks/analytics/use-seller-analytics-pro';

/**
 * Gera insights baseados em variação temporal (comparação com período anterior)
 */
export function generateTemporalInsights(
  analytics: SellerAnalyticsPro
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
  
  // Insight: Visitas subiu >100% OU primeira vez com dados (Positivo)
  if (visitChange === Infinity || visitChange > 100) {
    insights.push({
      id: 'growth_visits',
      type: 'positive',
      title: visitChange === Infinity ? 'Bem-vinda à Modify!' : 'Visitas Dobraram!',
      description: visitChange === Infinity
        ? 'Suas primeiras visitas chegaram! Garanta uma boa primeira impressão: verifique se as fotos estão em alta qualidade, os preços corretos e o guia de medidas preenchido.'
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
      title: salesChange === Infinity ? 'Primeira Venda Realizada!' : 'Crescimento Expressivo nas Vendas',
      description: salesChange === Infinity
        ? 'Parabéns pela primeira venda! Envie rápido, embale com carinho e fique atenta aos pedidos. Uma boa experiência faz o cliente voltar e recomendar sua marca.'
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
