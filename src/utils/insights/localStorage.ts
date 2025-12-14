// Funções para gerenciar histórico de insights no localStorage

import type { InsightsHistory, InsightsHistoryWithMetadata, InsightsHistoryMetadata, InsightHistoryEntry } from '../../types/insights';
import { getLastMonday } from './cycle';

const STORAGE_KEY = 'insights_history';
const LAST_GENERATION_KEY = 'insights_last_generation';
const CACHED_INSIGHTS_KEY = 'insights_cached';

/**
 * Obtém o histórico de insights do localStorage de forma segura
 * Retorna objeto vazio em caso de erro
 */
export function getInsightsHistorySafe(): InsightsHistory {
  try {
    const stored = localStorage.getItem(STORAGE_KEY);
    if (!stored) return {};
    
    const parsed = JSON.parse(stored) as InsightsHistoryWithMetadata;
    // Filtrar apenas entries (excluir _metadata e outros metadados)
    const history: InsightsHistory = {};
    Object.keys(parsed).forEach(key => {
      if (key === '_metadata') return;
      const entry = parsed[key];
      // Verificar se é uma entrada válida (tem last_shown)
      if (entry && 'last_shown' in entry) {
        history[key] = entry as InsightHistoryEntry;
      }
    });
    return history;
  } catch (error) {
    console.warn('Erro ao ler histórico de insights do localStorage:', error);
    return {}; // Retornar objeto vazio em caso de erro
  }
}

/**
 * Salva o histórico de insights no localStorage de forma segura
 * Não quebra a aplicação se localStorage falhar
 */
export function saveInsightsHistorySafe(history: InsightsHistory): void {
  try {
    // Ler metadata existente se houver
    const stored = localStorage.getItem(STORAGE_KEY);
    let existingMetadata: InsightsHistoryMetadata | undefined;
    if (stored) {
      try {
        const parsed = JSON.parse(stored) as InsightsHistoryWithMetadata;
        if (parsed._metadata && 'last_cleanup' in parsed._metadata) {
          existingMetadata = parsed._metadata as InsightsHistoryMetadata;
        }
      } catch {
        // Ignorar erro
      }
    }
    
    const withMetadata: InsightsHistoryWithMetadata = {
      ...history,
      _metadata: existingMetadata || { last_cleanup: new Date().toISOString(), version: 1 }
    };
    localStorage.setItem(STORAGE_KEY, JSON.stringify(withMetadata));
  } catch (error) {
    console.warn('Erro ao salvar histórico de insights no localStorage:', error);
    // Não quebrar a aplicação se localStorage falhar
  }
}

/**
 * Limpa histórico antigo (>30 dias) para evitar exceder quota do localStorage
 */
export function cleanupInsightsHistory(): void {
  try {
    const history = getInsightsHistorySafe();
    const thirtyDaysAgo = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);
    
    let cleaned = false;
    Object.keys(history).forEach(key => {
      if (key === '_metadata') return;
      
      const entry = history[key];
      if (entry && 'last_shown' in entry && entry.last_shown) {
        try {
          const lastShown = new Date(entry.last_shown);
          if (lastShown < thirtyDaysAgo) {
            delete history[key];
            cleaned = true;
          }
        } catch (error) {
          // Se data inválida, remover entrada
          delete history[key];
          cleaned = true;
        }
      }
    });
    
    if (cleaned) {
      saveInsightsHistorySafe(history);
    }
  } catch (error) {
    console.warn('Erro ao limpar histórico:', error);
  }
}

/**
 * Verifica se deve executar limpeza do histórico (apenas uma vez por dia)
 */
export function shouldCleanupHistory(): boolean {
  try {
    const stored = localStorage.getItem(STORAGE_KEY);
    if (!stored) return true;
    
    const parsed = JSON.parse(stored) as InsightsHistoryWithMetadata;
    const metadata = parsed._metadata;
    
    if (!metadata || !('last_cleanup' in metadata)) return true;
    
    const lastCleanup = (metadata as InsightsHistoryMetadata).last_cleanup;
    if (!lastCleanup) return true;
    
    const lastCleanupDate = new Date(lastCleanup);
    const oneDayAgo = new Date(Date.now() - 24 * 60 * 60 * 1000);
    
    return lastCleanupDate < oneDayAgo;
  } catch {
    return false;
  }
}

/**
 * Salva timestamp da última geração de insights
 */
export function saveLastGeneration(): void {
  try {
    localStorage.setItem(LAST_GENERATION_KEY, new Date().toISOString());
  } catch (error) {
    console.warn('Erro ao salvar última geração:', error);
  }
}

/**
 * Obtém timestamp da última geração de insights
 */
export function getLastGeneration(): string | null {
  try {
    return localStorage.getItem(LAST_GENERATION_KEY);
  } catch (error) {
    console.warn('Erro ao ler última geração:', error);
    return null;
  }
}

/**
 * Salva insights gerados no cache (para reutilização durante a semana)
 */
export function saveCachedInsights(insights: import('../../types/insights').Insight[], sellerId: string, period: string): void {
  try {
    const cacheKey = `${CACHED_INSIGHTS_KEY}_${sellerId}_${period}`;
    const cacheData = {
      insights,
      generatedAt: new Date().toISOString(),
      sellerId,
      period,
    };
    localStorage.setItem(cacheKey, JSON.stringify(cacheData));
  } catch (error) {
    console.warn('Erro ao salvar insights em cache:', error);
  }
}

/**
 * Obtém insights do cache (se ainda válidos)
 * Retorna null se não houver cache ou se expirou
 */
export function getCachedInsights(sellerId: string, period: string): import('../../types/insights').Insight[] | null {
  try {
    const cacheKey = `${CACHED_INSIGHTS_KEY}_${sellerId}_${period}`;
    const cached = localStorage.getItem(cacheKey);
    
    if (!cached) return null;
    
    const cacheData = JSON.parse(cached);
    
    // Verificar se é do mesmo seller e período
    if (cacheData.sellerId !== sellerId || cacheData.period !== period) {
      return null;
    }
    
    // Verificar se não expirou (2 semanas)
    const generatedAt = new Date(cacheData.generatedAt);
    const twoWeeksAgo = new Date(Date.now() - 14 * 24 * 60 * 60 * 1000);
    
    if (generatedAt < twoWeeksAgo) {
      // Cache expirado, remover
      localStorage.removeItem(cacheKey);
      return null;
    }
    
    // NOVA VERIFICAÇÃO: Se cache é anterior à última segunda 7h BRT, invalidar
    const now = new Date();
    const lastMonday7AM = getLastMonday(now);
    
    // Se cache foi gerado antes da última segunda 7h, invalidar
    if (generatedAt < lastMonday7AM) {
      localStorage.removeItem(cacheKey);
      return null;
    }
    
    return cacheData.insights || null;
  } catch (error) {
    console.warn('Erro ao ler insights do cache:', error);
    return null;
  }
}

/**
 * Limpa cache de insights (útil para forçar nova geração)
 */
export function clearCachedInsights(sellerId?: string, period?: string): void {
  try {
    if (sellerId && period) {
      // Limpar cache específico
      const cacheKey = `${CACHED_INSIGHTS_KEY}_${sellerId}_${period}`;
      localStorage.removeItem(cacheKey);
    } else {
      // Limpar todos os caches
      const keys = Object.keys(localStorage);
      keys.forEach(key => {
        if (key.startsWith(CACHED_INSIGHTS_KEY)) {
          localStorage.removeItem(key);
        }
      });
    }
  } catch (error) {
    console.warn('Erro ao limpar cache de insights:', error);
  }
}
