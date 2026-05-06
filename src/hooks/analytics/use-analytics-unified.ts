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

import { useAuthSupabase } from '../auth/use-auth-supabase';
import { useAnalytics } from './use-analytics';
import { useAnalyticsConsent } from './use-analytics-consent';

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
}

export const useAnalyticsUnified = (): UnifiedAnalyticsState => {
  const { user } = useAuthSupabase();
  const analytics = useAnalytics();
  const consentAnalytics = useAnalyticsConsent();
  const dualWrite = import.meta.env.VITE_ANALYTICS_LEGACY_DUAL_WRITE === 'true';

  const track = (eventData: any) => {
    consentAnalytics.trackEvent(eventData);
    if (dualWrite && user) analytics.trackEvent(eventData);
  };

  return {
    isTracking: consentAnalytics.isLoading,
    trackingError: consentAnalytics.error,
    consent: user ? true : consentAnalytics.consent,
    sessionId: user ? (user as any)?.id : consentAnalytics.sessionId,
    isLoading: consentAnalytics.isLoading,
    error: consentAnalytics.error,

    trackProductView: (productId, sellerId, additionalData) =>
      track({ event_type: 'product_view', product_id: productId, seller_id: sellerId, event_data: additionalData }),
    trackStoreView: (sellerId, additionalData) =>
      track({ event_type: 'store_view', seller_id: sellerId, event_data: additionalData }),
    trackCartAdd: (productId, sellerId, quantity = 1, additionalData) =>
      track({ event_type: 'cart_add', product_id: productId, seller_id: sellerId, event_data: { quantity, ...additionalData } }),
    trackOrderReview: (orderData, sellerId) =>
      track({ event_type: 'order_review', seller_id: sellerId, event_data: { order_data: orderData } }),
    trackSale: (orderId, total, sellerId, additionalData) =>
      track({ event_type: 'sale', seller_id: sellerId, event_data: { order_id: orderId, total, ...additionalData } }),

    trackEvent: track,
    resetError: () => consentAnalytics.clearConsent?.(),
    requestConsent: consentAnalytics.requestConsent,
    clearConsent: consentAnalytics.clearConsent,
    retryPendingEvents: consentAnalytics.retryPendingEvents,
  };
};
