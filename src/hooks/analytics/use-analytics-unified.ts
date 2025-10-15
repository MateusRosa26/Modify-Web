// apps/mobile/hooks/use-analytics-unified.ts
// Fase 8.1.4: Hook Unificado de Analytics
// Integra useAnalytics (usuários logados) + useAnalyticsConsent (usuários não logados)
// 
// ⚠️ IMPORTANTE: Este hook substitui useAnalytics nos componentes
// - Usuários logados: usa useAnalytics (sistema existente, inalterado)
// - Usuários não logados: usa useAnalyticsConsent (sistema novo)
// 
// BENEFÍCIOS:
// - Zero alterações no código existente
// - Detecção automática de usuário logado/não logado
// - Interface idêntica para o desenvolvedor
// - Conformidade legal total (LGPD/GDPR)

import { useAuthSupabase } from './use-auth-supabase';
import { useAnalytics } from './use-analytics';
import { useAnalyticsConsent } from './use-analytics-consent';
import { useAnalyticsRetry } from './analytics/use-analytics-retry';
import { useConnectivity } from './analytics/use-connectivity';
import { useAnalyticsCleanup } from './analytics/use-analytics-cleanup';
import { useDeviceTrackingContext } from './analytics/use-device-tracking-context';

// Re-exportar tipos do useAnalytics para compatibilidade
export type {
  AnalyticsEventType,
  SafeEventData,
  AnalyticsEventData,
  TrackingResponse
} from './use-analytics';

// Interface unificada que combina ambos os hooks
export interface UnifiedAnalyticsState {
  // Estado de tracking
  isTracking: boolean;
  trackingError: any;
  
  // Estado de consentimento (apenas para usuários não logados)
  consent?: boolean | null;
  sessionId?: string | null;
  isLoading?: boolean;
  error?: string | null;
  
  // Métodos de tracking (compatíveis com useAnalytics)
  trackProductView: (productId: string, sellerId: string, additionalData?: any) => void;
  trackStoreView: (sellerId: string, additionalData?: any) => void;
  trackCartAdd: (productId: string, sellerId: string, quantity?: number, additionalData?: any) => void;
  trackOrderReview: (orderData: any, sellerId: string) => void;
  trackSale: (orderId: string, total: number, sellerId: string, additionalData?: any) => void;
  
  // Métodos de consentimento (apenas para usuários não logados)
  requestConsent?: (choice: 'accept' | 'reject') => Promise<void>;
  clearConsent?: () => Promise<void>;
  retryPendingEvents?: () => Promise<void>;
  
  // Método genérico
  trackEvent: (eventData: any) => void;
  
  // Reset de erro
  resetError: () => void;
  
  // Funcionalidades da Fase 8.2 (Retry e Persistência)
  pendingEventsCount: number;
  isRetrying: boolean;
  retryError: string | null;
  lastRetryTime: string | null;
  
  // Funcionalidades de Conectividade
  isConnected: boolean;
  isInternetReachable: boolean;
  connectionType: string | null;
  connectionStable: boolean;
  
  // Funcionalidades de Limpeza
  isCleaning: boolean;
  lastCleanup: string | null;
  nextCleanup: string | null;
  cleanupResult: any;
  
  // Funcionalidades de Cross-Device Tracking
  deviceFingerprint: string | null;
  isDeviceTracking: boolean;
  correlatedDevices: any[];
  mergeResult: any;
  isMerging: boolean;
  correlationStrength: number;
}

export const useAnalyticsUnified = (): UnifiedAnalyticsState => {
  const { user } = useAuthSupabase();
  
  // SEMPRE chamar todos os hooks na mesma ordem (regra dos hooks do React)
  const analytics = useAnalytics();
  const consentAnalytics = useAnalyticsConsent();
  const retry = useAnalyticsRetry();
  const connectivity = useConnectivity();
  const cleanup = useAnalyticsCleanup();
  const deviceTracking = useDeviceTrackingContext();
  
  // Se usuário está logado, usar sistema existente (useAnalytics)
  if (user) {
    
    return {
      // Estado de tracking
      isTracking: analytics.isTracking,
      trackingError: analytics.trackingError,
      
      // Métodos de tracking (sistema existente)
      trackProductView: analytics.trackProductView,
      trackStoreView: analytics.trackStoreView,
      trackCartAdd: analytics.trackCartAdd,
      trackOrderReview: analytics.trackOrderReview,
      trackSale: analytics.trackSale,
      
      // Método genérico
      trackEvent: analytics.trackEvent,
      
      // Reset de erro
      resetError: analytics.resetError,
      
      // Estado de consentimento (usuários logados consentem implicitamente)
      consent: true, // Usuários logados sempre "consentem" implicitamente
      sessionId: (user as any)?.id, // Usar ID do usuário como session_id
      isLoading: false,
      error: null,
      
      // Métodos de consentimento (não aplicáveis para usuários logados)
      requestConsent: undefined,
      clearConsent: undefined,
      retryPendingEvents: undefined,
      
      // Funcionalidades da Fase 8.2
      pendingEventsCount: retry.getPendingCount(),
      isRetrying: retry.isRetrying,
      retryError: retry.retryError,
      lastRetryTime: retry.lastRetryTime,
      
      // Funcionalidades de Conectividade
      isConnected: connectivity.isConnected,
      isInternetReachable: connectivity.isInternetReachable,
      connectionType: connectivity.type,
      connectionStable: connectivity.connectionStable,
      
      // Funcionalidades de Limpeza
      isCleaning: cleanup.isCleaning,
      lastCleanup: cleanup.lastCleanup,
      nextCleanup: cleanup.nextCleanup,
      cleanupResult: cleanup.cleanupResult,
      
      // Funcionalidades de Cross-Device Tracking
      deviceFingerprint: deviceTracking.deviceFingerprint?.fingerprint || null,
      isDeviceTracking: deviceTracking.isTracking,
      correlatedDevices: deviceTracking.correlatedDevices,
      mergeResult: deviceTracking.mergeResult,
      isMerging: deviceTracking.isMerging,
      correlationStrength: deviceTracking.correlationStrength
    };
  }
  
  // Se usuário não está logado, usar sistema de consentimento (useAnalyticsConsent)
  
  // Adaptar interface do useAnalyticsConsent para ser compatível com useAnalytics
  const adaptedTrackProductView = (productId: string, sellerId: string, additionalData?: any) => {
    consentAnalytics.trackEvent({
      event_type: 'product_view',
      product_id: productId,
      seller_id: sellerId,
      event_data: additionalData
    });
  };
  
  const adaptedTrackStoreView = (sellerId: string, additionalData?: any) => {
    consentAnalytics.trackEvent({
      event_type: 'store_view',
      seller_id: sellerId,
      event_data: additionalData
    });
  };
  
  const adaptedTrackCartAdd = (productId: string, sellerId: string, quantity: number = 1, additionalData?: any) => {
    consentAnalytics.trackEvent({
      event_type: 'cart_add',
      product_id: productId,
      seller_id: sellerId,
      event_data: {
        quantity,
        ...additionalData
      }
    });
  };
  
  const adaptedTrackOrderReview = (orderData: any, sellerId: string) => {
    consentAnalytics.trackEvent({
      event_type: 'order_review',
      seller_id: sellerId,
      event_data: {
        order_data: orderData
      }
    });
  };
  
  const adaptedTrackSale = (orderId: string, total: number, sellerId: string, additionalData?: any) => {
    consentAnalytics.trackEvent({
      event_type: 'sale',
      seller_id: sellerId,
      event_data: {
        order_id: orderId,
        total,
        ...additionalData
      }
    });
  };
  
  const adaptedTrackEvent = (eventData: any) => {
    consentAnalytics.trackEvent(eventData);
  };
  
  const adaptedResetError = () => {
    // useAnalyticsConsent não tem resetError, mas podemos limpar o estado
    if (consentAnalytics.clearConsent) {
      consentAnalytics.clearConsent();
    }
  };
  
  return {
    // Estado de tracking (adaptado)
    isTracking: consentAnalytics.isLoading,
    trackingError: consentAnalytics.error,
    
    // Estado de consentimento
    consent: consentAnalytics.consent,
    sessionId: consentAnalytics.sessionId,
    isLoading: consentAnalytics.isLoading,
    error: consentAnalytics.error,
    
    // Métodos de tracking (adaptados)
    trackProductView: adaptedTrackProductView,
    trackStoreView: adaptedTrackStoreView,
    trackCartAdd: adaptedTrackCartAdd,
    trackOrderReview: adaptedTrackOrderReview,
    trackSale: adaptedTrackSale,
    
    // Método genérico
    trackEvent: adaptedTrackEvent,
    
    // Reset de erro
    resetError: adaptedResetError,
    
    // Métodos de consentimento
    requestConsent: consentAnalytics.requestConsent,
    clearConsent: consentAnalytics.clearConsent,
    retryPendingEvents: consentAnalytics.retryPendingEvents,
    
    // Funcionalidades da Fase 8.2
    pendingEventsCount: retry.getPendingCount(),
    isRetrying: retry.isRetrying,
    retryError: retry.retryError,
    lastRetryTime: retry.lastRetryTime,
    
    // Funcionalidades de Conectividade
    isConnected: connectivity.isConnected,
    isInternetReachable: connectivity.isInternetReachable,
    connectionType: connectivity.type,
    connectionStable: connectivity.connectionStable,
    
    // Funcionalidades de Limpeza
    isCleaning: cleanup.isCleaning,
    lastCleanup: cleanup.lastCleanup,
    nextCleanup: cleanup.nextCleanup,
    cleanupResult: cleanup.cleanupResult,
    
    // Funcionalidades de Cross-Device Tracking
    deviceFingerprint: deviceTracking.deviceFingerprint?.fingerprint || null,
    isDeviceTracking: deviceTracking.isTracking,
    correlatedDevices: deviceTracking.correlatedDevices,
    mergeResult: deviceTracking.mergeResult,
    isMerging: deviceTracking.isMerging,
    correlationStrength: deviceTracking.correlationStrength
  };
};
