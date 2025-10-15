// apps/mobile/utils/analytics/retry-utils.ts
// Fase 8.2.1: Utilitários de Retry Inteligente
// Sistema de retry com backoff exponencial e jitter

import AsyncStorage from '@react-native-async-storage/async-storage';

// Interface para eventos pendentes
export interface PendingEvent {
  id: string;
  eventData: any;
  attempts: number;
  maxAttempts: number;
  lastAttempt: string;
  createdAt: string;
}

// Configurações de retry
export const RETRY_CONFIG = {
  MAX_ATTEMPTS: 3,
  BASE_DELAY: 1000, // 1 segundo
  MAX_DELAY: 30000, // 30 segundos
  JITTER_FACTOR: 0.1, // 10% de jitter
  STORAGE_KEY: 'pending_analytics_events'
};

// Gerar ID único para evento
export const generateEventId = (): string => {
  return `event_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
};

// Calcular delay com backoff exponencial e jitter
export const calculateRetryDelay = (attempt: number): number => {
  const exponentialDelay = RETRY_CONFIG.BASE_DELAY * Math.pow(2, attempt - 1);
  const cappedDelay = Math.min(exponentialDelay, RETRY_CONFIG.MAX_DELAY);
  
  // Adicionar jitter para evitar thundering herd
  const jitter = cappedDelay * RETRY_CONFIG.JITTER_FACTOR * Math.random();
  const finalDelay = cappedDelay + jitter;
  
  return Math.floor(finalDelay);
};

// Salvar evento pendente no AsyncStorage
export const savePendingEvent = async (eventData: any): Promise<string> => {
  try {
    const eventId = generateEventId();
    const pendingEvent: PendingEvent = {
      id: eventId,
      eventData,
      attempts: 0,
      maxAttempts: RETRY_CONFIG.MAX_ATTEMPTS,
      lastAttempt: new Date().toISOString(),
      createdAt: new Date().toISOString()
    };

    const existingEvents = await getPendingEvents();
    const updatedEvents = [...existingEvents, pendingEvent];
    
    await AsyncStorage.setItem(
      RETRY_CONFIG.STORAGE_KEY, 
      JSON.stringify(updatedEvents)
    );
    
    return eventId;
  } catch (error) {
    console.error('Erro ao salvar evento pendente:', error);
    throw error;
  }
};

// Buscar eventos pendentes do AsyncStorage
export const getPendingEvents = async (): Promise<PendingEvent[]> => {
  try {
    const eventsJson = await AsyncStorage.getItem(RETRY_CONFIG.STORAGE_KEY);
    return eventsJson ? JSON.parse(eventsJson) : [];
  } catch (error) {
    console.error('Erro ao buscar eventos pendentes:', error);
    return [];
  }
};

// Remover evento pendente do AsyncStorage
export const removePendingEvent = async (eventId: string): Promise<void> => {
  try {
    const events = await getPendingEvents();
    const filteredEvents = events.filter(event => event.id !== eventId);
    
    await AsyncStorage.setItem(
      RETRY_CONFIG.STORAGE_KEY, 
      JSON.stringify(filteredEvents)
    );
  } catch (error) {
    console.error('Erro ao remover evento pendente:', error);
    throw error;
  }
};

// Atualizar tentativas de evento pendente
export const updatePendingEventAttempts = async (eventId: string): Promise<void> => {
  try {
    const events = await getPendingEvents();
    const updatedEvents = events.map(event => {
      if (event.id === eventId) {
        return {
          ...event,
          attempts: event.attempts + 1,
          lastAttempt: new Date().toISOString()
        };
      }
      return event;
    });
    
    await AsyncStorage.setItem(
      RETRY_CONFIG.STORAGE_KEY, 
      JSON.stringify(updatedEvents)
    );
  } catch (error) {
    console.error('Erro ao atualizar tentativas do evento:', error);
    throw error;
  }
};

// Limpar eventos antigos (mais de 7 dias)
export const cleanupOldPendingEvents = async (): Promise<number> => {
  try {
    const sevenDaysAgo = new Date();
    sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 7);
    
    const events = await getPendingEvents();
    const recentEvents = events.filter(event => 
      new Date(event.createdAt) > sevenDaysAgo
    );
    
    const removedCount = events.length - recentEvents.length;
    
    await AsyncStorage.setItem(
      RETRY_CONFIG.STORAGE_KEY, 
      JSON.stringify(recentEvents)
    );
    
    return removedCount;
  } catch (error) {
    console.error('Erro ao limpar eventos antigos:', error);
    return 0;
  }
};

// Verificar se evento pode ser tentado novamente
export const canRetryEvent = (event: PendingEvent): boolean => {
  const now = new Date();
  const lastAttempt = new Date(event.lastAttempt);
  const delay = calculateRetryDelay(event.attempts);
  const nextAttemptTime = new Date(lastAttempt.getTime() + delay);
  
  return event.attempts < event.maxAttempts && now >= nextAttemptTime;
};

// Obter eventos prontos para retry
export const getEventsReadyForRetry = async (): Promise<PendingEvent[]> => {
  try {
    const events = await getPendingEvents();
    return events.filter(canRetryEvent);
  } catch (error) {
    console.error('Erro ao buscar eventos prontos para retry:', error);
    return [];
  }
};
