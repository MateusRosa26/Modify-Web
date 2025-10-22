// apps/mobile/utils/analytics/cleanup-utils.ts
// Fase 8.2.3: Utilitários de Limpeza
// Sistema de limpeza automática de eventos antigos

// Web-compatible storage utilities
const storage = {
  getItem: (key: string): string | null => {
    try {
      return localStorage.getItem(key);
    } catch {
      return null;
    }
  },
  setItem: (key: string, value: string): void => {
    try {
      localStorage.setItem(key, value);
    } catch {
      // Silently fail if localStorage is not available
    }
  }
};
import { supabase } from '../../lib/supabase';

// Configurações de limpeza
export const CLEANUP_CONFIG = {
  EVENTS_RETENTION_DAYS: 7, // Eventos brutos por 7 dias
  METRICS_RETENTION_DAYS: 730, // Métricas agregadas por 2 anos
  INSIGHTS_RETENTION_DAYS: 30, // Insights por 30 dias
  PENDING_EVENTS_RETENTION_DAYS: 7, // Eventos pendentes por 7 dias
  CLEANUP_INTERVAL_HOURS: 24, // Limpeza a cada 24 horas
  BATCH_SIZE: 1000, // Processar em lotes de 1000
  STORAGE_KEYS: {
    PENDING_EVENTS: 'pending_analytics_events',
    LAST_CLEANUP: 'last_cleanup_time'
  }
};

// Interface para resultado de limpeza
export interface CleanupResult {
  eventsRemoved: number;
  metricsRemoved: number;
  insightsRemoved: number;
  pendingEventsRemoved: number;
  totalSpaceFreed: number;
  errors: string[];
}

// Calcular data de corte para limpeza
export const getCutoffDate = (days: number): string => {
  const cutoffDate = new Date();
  cutoffDate.setDate(cutoffDate.getDate() - days);
  return cutoffDate.toISOString();
};

// Limpar eventos antigos do banco de dados
export const cleanupOldEvents = async (): Promise<number> => {
  try {
    const cutoffDate = getCutoffDate(CLEANUP_CONFIG.EVENTS_RETENTION_DAYS);
    
    const { error, count } = await supabase
      .from('analytics_events')
      .delete()
      .lt('created_at', cutoffDate)
      .select('*');

    if (error) {
      console.error('Erro ao limpar eventos antigos:', error);
      return 0;
    }

    return count || 0;
  } catch (error) {
    console.error('Erro ao limpar eventos antigos:', error);
    return 0;
  }
};

// Limpar métricas antigas do banco de dados
export const cleanupOldMetrics = async (): Promise<number> => {
  try {
    const cutoffDate = getCutoffDate(CLEANUP_CONFIG.METRICS_RETENTION_DAYS);
    
    const { error, count } = await supabase
      .from('analytics_daily_metrics')
      .delete()
      .lt('date', cutoffDate.split('T')[0])
      .select('*');

    if (error) {
      console.error('Erro ao limpar métricas antigas:', error);
      return 0;
    }

    return count || 0;
  } catch (error) {
    console.error('Erro ao limpar métricas antigas:', error);
    return 0;
  }
};

// Limpar insights antigos do banco de dados
export const cleanupOldInsights = async (): Promise<number> => {
  try {
    const cutoffDate = getCutoffDate(CLEANUP_CONFIG.INSIGHTS_RETENTION_DAYS);
    
    const { error, count } = await supabase
      .from('analytics_insights')
      .delete()
      .lt('created_at', cutoffDate)
      .select('*');

    if (error) {
      console.error('Erro ao limpar insights antigos:', error);
      return 0;
    }

    return count || 0;
  } catch (error) {
    console.error('Erro ao limpar insights antigos:', error);
    return 0;
  }
};

// Limpar eventos pendentes antigos do AsyncStorage
export const cleanupOldPendingEvents = async (): Promise<number> => {
  try {
    const cutoffDate = getCutoffDate(CLEANUP_CONFIG.PENDING_EVENTS_RETENTION_DAYS);
    
    const eventsJson = storage.getItem(CLEANUP_CONFIG.STORAGE_KEYS.PENDING_EVENTS);
    if (!eventsJson) return 0;
    
    const events = JSON.parse(eventsJson);
    const recentEvents = events.filter((event: any) => 
      new Date(event.createdAt) > new Date(cutoffDate)
    );
    
    const removedCount = events.length - recentEvents.length;
    
    if (removedCount > 0) {
      storage.setItem(
        CLEANUP_CONFIG.STORAGE_KEYS.PENDING_EVENTS,
        JSON.stringify(recentEvents)
      );
    }
    
    return removedCount;
  } catch (error) {
    console.error('Erro ao limpar eventos pendentes antigos:', error);
    return 0;
  }
};

// Verificar se deve executar limpeza
export const shouldRunCleanup = async (): Promise<boolean> => {
  try {
    const lastCleanupJson = storage.getItem(CLEANUP_CONFIG.STORAGE_KEYS.LAST_CLEANUP);
    if (!lastCleanupJson) return true;
    
    const lastCleanup = new Date(lastCleanupJson);
    const now = new Date();
    const hoursSinceLastCleanup = (now.getTime() - lastCleanup.getTime()) / (1000 * 60 * 60);
    
    return hoursSinceLastCleanup >= CLEANUP_CONFIG.CLEANUP_INTERVAL_HOURS;
  } catch (error) {
    console.error('Erro ao verificar se deve executar limpeza:', error);
    return true; // Executar limpeza em caso de erro
  }
};

// Marcar limpeza como executada
export const markCleanupExecuted = async (): Promise<void> => {
  try {
    storage.setItem(
      CLEANUP_CONFIG.STORAGE_KEYS.LAST_CLEANUP,
      new Date().toISOString()
    );
  } catch (error) {
    console.error('Erro ao marcar limpeza como executada:', error);
  }
};

// Executar limpeza completa
export const runFullCleanup = async (): Promise<CleanupResult> => {
  const result: CleanupResult = {
    eventsRemoved: 0,
    metricsRemoved: 0,
    insightsRemoved: 0,
    pendingEventsRemoved: 0,
    totalSpaceFreed: 0,
    errors: []
  };

  try {
    // Verificar se deve executar limpeza
    if (!(await shouldRunCleanup())) {
      console.log('Limpeza não necessária no momento');
      return result;
    }

    console.log('Iniciando limpeza de dados antigos...');

    // Limpar eventos antigos
    try {
      result.eventsRemoved = await cleanupOldEvents();
      console.log(`Eventos antigos removidos: ${result.eventsRemoved}`);
    } catch (error) {
      result.errors.push(`Erro ao limpar eventos: ${error}`);
    }

    // Limpar métricas antigas
    try {
      result.metricsRemoved = await cleanupOldMetrics();
      console.log(`Métricas antigas removidas: ${result.metricsRemoved}`);
    } catch (error) {
      result.errors.push(`Erro ao limpar métricas: ${error}`);
    }

    // Limpar insights antigos
    try {
      result.insightsRemoved = await cleanupOldInsights();
      console.log(`Insights antigos removidos: ${result.insightsRemoved}`);
    } catch (error) {
      result.errors.push(`Erro ao limpar insights: ${error}`);
    }

    // Limpar eventos pendentes antigos
    try {
      result.pendingEventsRemoved = await cleanupOldPendingEvents();
      console.log(`Eventos pendentes antigos removidos: ${result.pendingEventsRemoved}`);
    } catch (error) {
      result.errors.push(`Erro ao limpar eventos pendentes: ${error}`);
    }

    // Calcular espaço liberado (estimativa)
    result.totalSpaceFreed = 
      (result.eventsRemoved * 200) + // ~200 bytes por evento
      (result.metricsRemoved * 100) + // ~100 bytes por métrica
      (result.insightsRemoved * 500) + // ~500 bytes por insight
      (result.pendingEventsRemoved * 300); // ~300 bytes por evento pendente

    // Marcar limpeza como executada
    await markCleanupExecuted();

    console.log(`Limpeza concluída: ${result.eventsRemoved + result.metricsRemoved + result.insightsRemoved + result.pendingEventsRemoved} registros removidos`);
    
  } catch (error) {
    console.error('Erro durante limpeza completa:', error);
    result.errors.push(`Erro geral: ${error}`);
  }

  return result;
};
