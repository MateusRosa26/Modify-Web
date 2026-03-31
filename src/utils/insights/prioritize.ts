// Funções para priorizar e filtrar insights

import type { Insight } from '../../types/insights';
import { getInsightsHistorySafe, saveInsightsHistorySafe } from './localStorage';

/**
 * Remove insights duplicados (mesmo ID)
 */
export function removeDuplicateInsights(insights: Insight[]): Insight[] {
  const seen = new Set<string>();
  return insights.filter(insight => {
    if (seen.has(insight.id)) {
      return false; // Já existe, remover
    }
    seen.add(insight.id);
    return true;
  });
}

/**
 * Filtra e prioriza insights baseado em cooldown, severidade e limites
 */
export function filterAndPrioritizeInsights(insights: Insight[]): Insight[] {
  if (insights.length === 0) return [];
  
  // 1. Remover duplicados
  const uniqueInsights = removeDuplicateInsights(insights);
  
  // 2. Severidades já estão definidas manualmente (não precisa aplicar hierarquia)
  const insightsWithSeverity = uniqueInsights;
  
  // 3. Filtrar por cooldown (localStorage com fallback)
  const history = getInsightsHistorySafe();
  const now = new Date();
  const twoWeeksInMs = 14 * 24 * 60 * 60 * 1000;
  
  const filtered = insightsWithSeverity.filter(insight => {
    const historyEntry = history[insight.id];
    
    // Verificar se é uma entrada válida (não é metadata)
    if (!historyEntry || !('last_shown' in historyEntry)) {
      return true; // Sem histórico, pode mostrar
    }
    
    // Se foi resolvido, não mostrar (por enquanto - revalidação será implementada depois)
    if (historyEntry.resolved) {
      return false;
    }
    
    // Se está em cooldown, não mostrar
    if (historyEntry.last_shown) {
      try {
        const lastShown = new Date(historyEntry.last_shown);
        const twoWeeksAgo = new Date(now.getTime() - twoWeeksInMs);
        
        if (lastShown > twoWeeksAgo) {
          return false; // Ainda em cooldown
        }
      } catch (error) {
        // Se data inválida, ignorar histórico
        console.warn('Data inválida no histórico:', error);
      }
    }
    
    return true;
  });
  
  // 4. Ordenar por severidade e prioridade
  const severityOrder = { critical: 0, alert: 1, positive: 2 };
  
  // Ordem de prioridade por categoria (menor número = maior prioridade)
  const categoryPriority: Record<string, number> = {
    compound: 0,    // Mais prioritário (diagnóstico completo)
    catalog: 1,     // Ações diretas
    segmentation: 1, // Segmentação de clientes
    temporal: 2,    // Tendências
    product: 2,     // Produto específico
    rating: 2,      // Avaliações
    funnel: 3,      // Etapa por etapa
    coupon: 3,      // Cupons
  };
  
  // Ordem de prioridade dentro do funil (etapa mais avançada = mais urgente)
  const funnelStagePriority: Record<string, number> = {
    'very_low_review_to_sale': 0,      // Revisão → Venda (mais urgente)
    'low_review_to_sale': 0,
    'drop_review_to_sale': 0,
    'high_review_to_sale': 0,
    'perfect_review_to_sale': 0,
    'low_cart_to_review': 1,            // Carrinho → Revisão
    'medium_cart_to_review': 1,
    'drop_cart_to_review': 1,
    'high_cart_to_review': 1,
    'low_product_to_cart': 2,            // Produtos → Carrinho
    'low_product_to_cart_no_quality': 2,
    'low_product_to_cart_high_ticket': 2,
    'drop_product_to_cart': 2,
    'high_product_to_cart': 2,
    'low_store_to_product': 3,           // Visitas → Produtos
    'drop_store_to_product': 3,
    'high_store_to_product': 3,
    'growth_store_to_product': 3,
    'low_total_conversion': 4,           // Conversão Total (menos urgente)
    'high_total_conversion': 4,
    'growth_total_conversion': 4,
  };
  
  filtered.sort((a, b) => {
    // Primeiro: por severidade
    const severityDiff = severityOrder[a.type] - severityOrder[b.type];
    if (severityDiff !== 0) return severityDiff;
    
    // Se mesma severidade: por categoria
    const categoryDiff = (categoryPriority[a.category] || 999) - (categoryPriority[b.category] || 999);
    if (categoryDiff !== 0) return categoryDiff;
    
    // Se mesma categoria e é funil: por etapa do funil
    if (a.category === 'funnel' && b.category === 'funnel') {
      const stageDiff = (funnelStagePriority[a.id] || 999) - (funnelStagePriority[b.id] || 999);
      if (stageDiff !== 0) return stageDiff;
    }
    
    // Se tudo igual, manter ordem original
    return 0;
  });
  
  // 5. Limitar a 3 insights (máximo 1 positivo)
  const result: Insight[] = [];
  let positiveCount = 0;
  
  for (const insight of filtered) {
    if (result.length >= 5) break;

    if (insight.type === 'positive') {
      if (positiveCount >= 2) continue; // Máximo 2 positivos
      positiveCount++;
    }
    
    result.push(insight);
  }
  
  // 6. Salvar no histórico
  if (result.length > 0) {
    const updatedHistory = { ...history };
    result.forEach(insight => {
      if (!updatedHistory[insight.id]) {
        updatedHistory[insight.id] = {
          last_shown: new Date().toISOString(),
          times_shown: 0,
          resolved: false,
        };
      }
      const entry = updatedHistory[insight.id];
      if (entry && 'last_shown' in entry) {
        entry.last_shown = new Date().toISOString();
        entry.times_shown = (entry.times_shown || 0) + 1;
      }
    });
    saveInsightsHistorySafe(updatedHistory);
  }
  
  return result;
}
