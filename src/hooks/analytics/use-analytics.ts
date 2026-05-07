import { useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "../../lib/supabase";
import { getAnalyticsEnrichment } from "@utils/collect/init";
import { enqueueEvent } from "@utils/collect/event-queue";
import type { CollectedEvent, CollectedEventType } from "@utils/collect/types";
import { useRef, useCallback } from "react";

// Tipos de eventos de analytics
export type AnalyticsEventType = 
  // Existentes (5)
  | 'product_view' 
  | 'store_view' 
  | 'cart_add' 
  | 'order_review' 
  | 'sale'
  // Sprint 1 - Críticos (7)
  | 'cart_remove'
  | 'wishlist_add'
  | 'wishlist_remove'
  | 'checkout_start'
  | 'checkout_step'
  | 'coupon_applied'
  | 'coupon_removed'
  // Sprint 2 - Importantes (3)
  | 'search'
  | 'filter_applied'
  | 'payment_method_selected'
  // Sprint 3 - Funil expandido (1)
  | 'product_impression';

// Validação de event_type
const VALID_EVENT_TYPES: AnalyticsEventType[] = [
  // Existentes (5)
  'product_view', 'store_view', 'cart_add', 'order_review', 'sale',
  // Sprint 1 - Críticos (7)
  'cart_remove', 'wishlist_add', 'wishlist_remove', 
  'checkout_start', 'checkout_step',
  'coupon_applied', 'coupon_removed',
  // Sprint 2 - Importantes (3)
  'search', 'filter_applied', 'payment_method_selected',
  // Sprint 3 - Funil expandido (1)
  'product_impression'
];

// Interface para dados seguros do evento
export interface SafeEventData {
  // Campos gerais
  platform?: string;
  app_version?: string;
  user_type?: string;
  user_id?: string;
  quantity?: number;
  order_id?: string;
  total?: number;
  price?: number;
  reason?: string;
  
  // Order data
  order_data?: {
    order_id?: string;
    total?: number;
    items?: Array<{
      product_id: string;
      quantity: number;
      price: number;
    }>;
    customer_info?: {
      name?: string;
      email?: string;
    };
  };
  
  // Wishlist
  item_id?: string;
  item_type?: 'product' | 'store';
  
  // Checkout
  step_name?: string;
  step_number?: number;
  cart_value?: number;
  items_count?: number;
  
  // Coupon
  coupon_code?: string;
  discount_amount?: number;
  
  // Search
  query?: string;
  results_count?: number;
  
  // Filters
  filter_type?: string;
  filter_value?: string | string[];
  
  // Payment
  payment_method?: string;

  // Source tracking (product_view origin)
  source?: 'store' | 'marketplace';

  // Product context (shared by product_view and product_impression)
  product_name?: string;
  product_price?: number;
  category_id?: string;
  subcategory_id?: string;

  // Store context
  store_name?: string;
  store_id?: string;
  is_verified?: boolean;
  total_products?: number;

  [key: string]: unknown; // Restrito a tipos conhecidos
}

// Interface para dados do evento
export interface AnalyticsEventData {
  event_type: AnalyticsEventType;
  product_id?: string;
  seller_id?: string; // ID do vendedor para analytics
  event_data?: SafeEventData;
  // Dados de valor para analytics
  product_price?: number;
  order_value?: number;
  quantity?: number;
}

// Interface para resposta do tracking
export interface TrackingResponse {
  success: boolean;
  event_id?: string;
  error?: string;
}

/**
 * @deprecated Use `useAnalyticsUnified` from `./use-analytics-unified` instead.
 * The unified hook routes all events through the consent pipeline. This
 * legacy hook is preserved only for direct callers that haven't migrated yet.
 * It should be removed in a follow-up PR once all call sites use the unified
 * hook or `useAnalyticsConsent.trackEvent` directly.
 */
export const useAnalytics = () => {
  // QueryClient para invalidação de cache
  const queryClient = useQueryClient();
  
  // Refs para debounce
  const lastTrackedEvents = useRef<Map<string, number>>(new Map());
  const DEBOUNCE_TIME = 2000; // 2 segundos

  // Mutation para tracking de eventos
  const trackEvent = useMutation({
    mutationFn: async (eventData: AnalyticsEventData): Promise<TrackingResponse> => {
      try {
        // Verificar autenticação
        const { data: { user } } = await supabase.auth.getUser();

        // Validar event_type
        if (!VALID_EVENT_TYPES.includes(eventData.event_type)) {
          throw new Error(`Tipo de evento inválido: ${eventData.event_type}`);
        }

        const enrichment = getAnalyticsEnrichment() as Record<string, unknown>;
        const collected: CollectedEvent = {
          event_type: eventData.event_type as CollectedEventType,
          session_id: enrichment.session_id as string,
          visitor_id: enrichment.visitor_id as string,
          user_id: user?.id ?? null,
          referrer: enrichment.referrer as string | undefined,
          utm_source: enrichment.utm_source as string | undefined,
          utm_medium: enrichment.utm_medium as string | undefined,
          utm_campaign: enrichment.utm_campaign as string | undefined,
          utm_term: enrichment.utm_term as string | undefined,
          utm_content: enrichment.utm_content as string | undefined,
          gclid: enrichment.gclid as string | undefined,
          fbclid: enrichment.fbclid as string | undefined,
          page_url: typeof window !== 'undefined' ? window.location.href : undefined,
          page_path: typeof window !== 'undefined' ? window.location.pathname : undefined,
          page_title: typeof document !== 'undefined' ? document.title : undefined,
          product_id: eventData.product_id,
          seller_id: eventData.seller_id,
          occurred_at: new Date().toISOString(),
          event_data: {
            ...eventData.event_data,
            product_price: eventData.product_price ?? null,
            order_value: eventData.order_value ?? null,
            quantity: eventData.quantity ?? 1,
          },
        };
        enqueueEvent(collected);

        // Invalidação automática: Invalidar cache de analytics quando novo evento é rastreado
        queryClient.invalidateQueries({
          queryKey: ["seller", "analytics"]
        });
        queryClient.invalidateQueries({
          queryKey: ["seller", "analytics-pro"]
        });

        return { ok: true } as unknown as TrackingResponse;

      } catch (error) {
        return {
          success: false,
          error: error instanceof Error ? error.message : 'Erro desconhecido'
        };
      }
    },
    onError: () => {
      // Error handling delegated to mutation consumer
    }
  });

  // Função para verificar se evento deve ser rastreado (debounce)
  const shouldTrackEvent = useCallback((eventType: string, productId?: string, sellerId?: string) => {
    const now = Date.now();
    const eventKey = `${eventType}_${productId || ''}_${sellerId || ''}`;
    const lastTracked = lastTrackedEvents.current.get(eventKey);
    
    if (lastTracked && (now - lastTracked) < DEBOUNCE_TIME) {
      return false;
    }
    
    lastTrackedEvents.current.set(eventKey, now);
    return true;
  }, [DEBOUNCE_TIME]);

  // Métodos específicos para cada tipo de evento
  const trackProductView = useCallback(async (productId: string, sellerId: string, additionalData?: SafeEventData) => {
    if (!shouldTrackEvent('product_view', productId, sellerId)) {
      return;
    }

    try {
      return trackEvent.mutate({
        event_type: 'product_view',
        product_id: productId,
        seller_id: sellerId,
        event_data: {
          ...additionalData
        }
      });
    } catch {
      return;
    }
  }, [shouldTrackEvent, trackEvent]);

  const trackStoreView = useCallback(async (sellerId: string, additionalData?: SafeEventData) => {
    if (!shouldTrackEvent('store_view', undefined, sellerId)) {
      return;
    }
    
    try {
      return trackEvent.mutate({
        event_type: 'store_view',
        seller_id: sellerId,
        event_data: {
          ...additionalData
        }
      });
    } catch {
      return;
    }
  }, [shouldTrackEvent, trackEvent]);

  const trackCartAdd = useCallback(async (productId: string, sellerId: string, quantity: number = 1, additionalData?: SafeEventData) => {
    // Validar parâmetros
    if (quantity <= 0) {
      throw new Error("Quantidade deve ser positiva");
    }
    if (!productId || productId.trim() === '') {
      throw new Error("Product ID é obrigatório");
    }
    if (!sellerId || sellerId.trim() === '') {
      throw new Error("Seller ID é obrigatório");
    }

    if (!shouldTrackEvent('cart_add', productId, sellerId)) {
      return;
    }

    try {
      return trackEvent.mutate({
        event_type: 'cart_add',
        product_id: productId,
        seller_id: sellerId,
        event_data: {
          quantity,
          ...additionalData
        }
      });
    } catch {
      return;
    }
  }, [shouldTrackEvent, trackEvent]);

  const trackOrderReview = useCallback(async (orderData: SafeEventData['order_data'], sellerId: string) => {
    // Validar parâmetros
    if (!orderData || typeof orderData !== 'object') {
      throw new Error("Order data é obrigatório e deve ser um objeto");
    }
    if (!sellerId || sellerId.trim() === '') {
      throw new Error("Seller ID é obrigatório");
    }

    if (!shouldTrackEvent('order_review', undefined, sellerId)) {
      return;
    }

    try {
      return trackEvent.mutate({
        event_type: 'order_review',
        seller_id: sellerId,
        event_data: {
          order_data: orderData
        }
      });
    } catch {
      return;
    }
  }, [trackEvent]);

  const trackSale = useCallback(async (orderId: string, total: number, sellerId: string, additionalData?: SafeEventData) => {
    // Validar parâmetros
    if (total < 0) {
      throw new Error("Total não pode ser negativo");
    }
    if (!orderId || orderId.trim() === '') {
      throw new Error("Order ID é obrigatório");
    }
    if (!sellerId || sellerId.trim() === '') {
      throw new Error("Seller ID é obrigatório");
    }

    if (!shouldTrackEvent('sale', orderId, sellerId)) {
      return;
    }

    try {
      return trackEvent.mutate({
        event_type: 'sale',
        seller_id: sellerId,
        event_data: {
          order_id: orderId,
          total,
          ...additionalData
        }
      });
    } catch {
      return;
    }
  }, [trackEvent]);

  return {
    // Métodos de tracking
    trackProductView,
    trackStoreView,
    trackCartAdd,
    trackOrderReview,
    trackSale,
    
    // Estado da mutation
    isTracking: trackEvent.isPending,
    trackingError: trackEvent.error,
    
    // Método genérico
    trackEvent: trackEvent.mutate,
    
    // Reset de erro
    resetError: trackEvent.reset
  };
};
