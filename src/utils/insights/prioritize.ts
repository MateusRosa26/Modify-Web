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
  // Verificar se estamos usando dados mockados - sempre ignorar cooldown em desenvolvimento
  // Para garantir que insights apareçam durante desenvolvimento, vamos ignorar cooldown
  const isUsingMockData = true; // Sempre true nesta branch de demonstração
  
  const history = getInsightsHistorySafe();
  const now = new Date();
  const twoWeeksInMs = 14 * 24 * 60 * 60 * 1000;
  
  console.log('🔍 DEBUG FILTRO:', {
    totalInsights: uniqueInsights.length,
    isUsingMockData,
    historyKeys: Object.keys(history).length,
    historyEntries: Object.keys(history).slice(0, 5)
  });
  
  const filtered = insightsWithSeverity.filter(insight => {
    // Se estiver usando dados mockados, ignorar cooldown para desenvolvimento
    if (isUsingMockData) {
      return true; // Mostrar todos os insights em modo mockado
    }
    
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
  
  console.log('🔍 DEBUG APÓS FILTRO:', {
    filtered: filtered.length,
    filteredIds: filtered.map(i => i.id)
  });
  
  // 4. Ordenar por severidade e prioridade
  const severityOrder = { critical: 0, alert: 1, positive: 2 };
  
  // Ordem de prioridade por categoria (menor número = maior prioridade)
  const categoryPriority: Record<string, number> = {
    compound: 0,    // Mais prioritário (diagnóstico completo)
    catalog: 1,     // Ações diretas
    temporal: 2,    // Tendências
    funnel: 3,      // Etapa por etapa
  };
  
  filtered.sort((a, b) => {
    // Primeiro: por severidade
    const severityDiff = severityOrder[a.type] - severityOrder[b.type];
    if (severityDiff !== 0) return severityDiff;
    
    // Se mesma severidade: por categoria
    const categoryDiff = (categoryPriority[a.category] || 999) - (categoryPriority[b.category] || 999);
    if (categoryDiff !== 0) return categoryDiff;
    
    // Se tudo igual, manter ordem original
    return 0;
  });
  
  // 5. Limitar a 3 insights com diversidade de tipos (1 crítico, 1 alerta, 1 positivo)
  const result: Insight[] = [];
  const hasType = { critical: false, alert: false, positive: false };
  
  // Primeira passagem: garantir um de cada tipo
  for (const insight of filtered) {
    if (result.length >= 3) break;
    
    // Se já temos todos os tipos, parar
    if (hasType.critical && hasType.alert && hasType.positive) break;
    
    // Se ainda não temos este tipo, adicionar
    if (!hasType[insight.type]) {
      result.push(insight);
      hasType[insight.type] = true;
    }
  }
  
  // Segunda passagem: preencher slots restantes com qualquer tipo (priorizando severidade)
  if (result.length < 3) {
    for (const insight of filtered) {
      if (result.length >= 3) break;
      
      // Pular se já está no resultado
      if (result.some(r => r.id === insight.id)) continue;
      
      // Adicionar se ainda temos espaço
      result.push(insight);
    }
  }
  
  // 6. Salvar no histórico
  if (result.length > 0) {
    const history = getInsightsHistorySafe();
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
