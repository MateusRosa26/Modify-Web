// Funções para priorizar e filtrar insights

import type { Insight, InsightsHistory } from '@types/insights';
import { getInsightsHistorySafe, saveInsightsHistorySafe } from './localStorage';

/**
 * Aplica hierarquia de severidade quando um insight tem múltiplas condições
 * Quando um insight tem duas condições, deve prevalecer a severidade mais grave
 */
export function applySeverityHierarchy(insights: Insight[]): Insight[] {
  return insights.map(insight => {
    // Se insight tem múltiplas condições, verificar qual é a mais grave
    if (insight.metadata?.conditions && Array.isArray(insight.metadata.conditions)) {
      const severities = insight.metadata.conditions.map((c: any) => c.severity);
      const severityOrder = { critical: 0, alert: 1, positive: 2 };
      
      // Encontrar a severidade mais grave (menor número)
      const mostSevere = severities.reduce((prev: string, curr: string) => {
        return severityOrder[prev as keyof typeof severityOrder] < 
               severityOrder[curr as keyof typeof severityOrder] 
          ? prev : curr;
      });
      
      // Atualizar tipo do insight se necessário
      if (mostSevere !== insight.type) {
        return { ...insight, type: mostSevere as Insight['type'] };
      }
    }
    
    return insight;
  });
}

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
  
  // 2. Aplicar hierarquia de severidade
  const insightsWithSeverity = applySeverityHierarchy(uniqueInsights);
  
  // 3. Filtrar por cooldown (localStorage com fallback)
  const history = getInsightsHistorySafe();
  const now = new Date();
  const twoWeeksInMs = 14 * 24 * 60 * 60 * 1000;
  
  const filtered = insightsWithSeverity.filter(insight => {
    const historyEntry = history[insight.id];
    
    // Se foi resolvido, não mostrar (por enquanto - revalidação será implementada depois)
    if (historyEntry?.resolved) {
      return false;
    }
    
    // Se está em cooldown, não mostrar
    if (historyEntry?.last_shown) {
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
  
  // 4. Ordenar por severidade (crítico > alerta > positivo)
  const severityOrder = { critical: 0, alert: 1, positive: 2 };
  filtered.sort((a, b) => {
    const severityDiff = severityOrder[a.type] - severityOrder[b.type];
    if (severityDiff !== 0) return severityDiff;
    
    // Se mesma severidade, manter ordem original (já vem priorizada)
    return 0;
  });
  
  // 5. Limitar a 3 insights (máximo 1 positivo)
  const result: Insight[] = [];
  let positiveCount = 0;
  
  for (const insight of filtered) {
    if (result.length >= 3) break;
    
    if (insight.type === 'positive') {
      if (positiveCount >= 1) continue; // Máximo 1 positivo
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
      updatedHistory[insight.id].last_shown = new Date().toISOString();
      updatedHistory[insight.id].times_shown = (updatedHistory[insight.id].times_shown || 0) + 1;
    });
    saveInsightsHistorySafe(updatedHistory);
  }
  
  return result;
}
