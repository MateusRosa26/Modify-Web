import { useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "../../lib/supabase";
import { getAnalyticsEnrichment } from "@utils/collect/init";
// Web-compatible platform detection
const Platform = {
  OS: 'web'
};
import { useRef, useCallback } from "react";
import { generateSessionId } from "./use-analytics-consent";
// Web-compatible device fingerprint function
const getCurrentFingerprint = async () => {
  return {
    fingerprint: 'web_' + Math.random().toString(36).substring(2, 15)
  };
};

// Definir __DEV__ baseado no ambiente
const __DEV__ = import.meta.env.DEV;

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

export const useAnalytics = () => {
  // QueryClient para invalidação de cache
  const queryClient = useQueryClient();
  
  // Refs para debounce
  const lastTrackedEvents = useRef<Map<string, number>>(new Map());
  const DEBOUNCE_TIME = 2000; // 2 segundos

  // Mutation para tracking de eventos
  const trackEvent = useMutation({
    mutationFn: async (eventData: AnalyticsEventData): Promise<TrackingResponse> => {
      // Log sempre para debug (pode ser removido em produção)
      console.log("📊 [ANALYTICS] Tracking event:", {
        type: eventData.event_type,
        product_id: eventData.product_id,
        seller_id: eventData.seller_id,
        timestamp: new Date().toISOString()
      });

      try {
        // Verificar autenticação
        const { data: { user } } = await supabase.auth.getUser();
        if (!user) {
          throw new Error("Usuário não autenticado");
        }

        // Verificar tipo de usuário
        const { data: profile } = await supabase
          .from("users")
          .select("user_type")
          .eq("id", user.id)
          .single();

        if (!profile || !['CLIENT', 'SELLER'].includes(profile.user_type)) {
          throw new Error("Apenas clientes e vendedores podem rastrear eventos");
        }

        // Validar event_type
        if (!VALID_EVENT_TYPES.includes(eventData.event_type)) {
          throw new Error(`Tipo de evento inválido: ${eventData.event_type}`);
        }

        // Determinar seller_id para analytics
        let sellerIdForAnalytics: string;
        
        if (profile.user_type === 'CLIENT') {
          // Cliente rastreia evento, precisa do seller_id
          if (!eventData.seller_id) {
            throw new Error("seller_id é obrigatório para clientes");
          }
          
          // CORREÇÃO: Verificar se seller_id existe na tabela users
          // Usar try-catch para capturar erros de RLS e outros problemas
          try {
            const { data: sellerExists, error: sellerError } = await supabase
              .from("users")
              .select("id, user_type")
              .eq("id", eventData.seller_id)
              .single();
              
            if (sellerError) {
              console.warn(`⚠️ Erro ao verificar seller ID ${eventData.seller_id}:`, sellerError.message);
              // Não falhar o tracking, apenas logar o warning
              sellerIdForAnalytics = eventData.seller_id;
            } else if (!sellerExists) {
              console.warn(`⚠️ Seller ID ${eventData.seller_id} não existe na tabela users`);
              // Não falhar o tracking, apenas logar o warning
              sellerIdForAnalytics = eventData.seller_id;
            } else if (sellerExists.user_type !== 'SELLER') {
              console.warn(`⚠️ Seller ID ${eventData.seller_id} não é um vendedor (tipo: ${sellerExists.user_type})`);
              // Não falhar o tracking, apenas logar o warning
              sellerIdForAnalytics = eventData.seller_id;
            } else {
              sellerIdForAnalytics = eventData.seller_id;
            }
          } catch (error) {
            console.warn(`⚠️ Erro inesperado ao verificar seller ID ${eventData.seller_id}:`, error);
            // Não falhar o tracking, apenas logar o warning
            sellerIdForAnalytics = eventData.seller_id;
          }
        } else {
          // Vendedor rastreia próprio evento
          sellerIdForAnalytics = user.id;
        }

        // Validar product_id se fornecido
        if (eventData.product_id) {
          const { data: product, error: productError } = await supabase
            .from("products")
            .select("id, seller_id")
            .eq("id", eventData.product_id)
            .single();

          if (productError || !product) {
            throw new Error(`Produto não encontrado: ${eventData.product_id}`);
          }

          // CORREÇÃO: Verificar se produto pertence ao vendedor correto
          // product.seller_id é seller_profiles.id, eventData.seller_id é auth.users.id
          if (profile.user_type === 'CLIENT') {
            // Buscar o user_id correspondente ao seller_profiles.id do produto
            const { data: sellerProfile, error: sellerError } = await supabase
              .from('seller_profiles')
              .select('user_id')
              .eq('id', product.seller_id)
              .single();

            if (sellerError || !sellerProfile) {
              console.warn("⚠️ Perfil do vendedor do produto não encontrado, continuando sem validação");
              // Não falhar, apenas logar o warning
            } else {
              // Comparar com o seller_id do evento (que é auth.users.id)
              if (sellerProfile.user_id !== eventData.seller_id) {
                console.warn("⚠️ Produto não pertence ao vendedor especificado, continuando sem validação");
                // Não falhar, apenas logar o warning
              }
            }
          }
        }

        // Gerar session_id para usuários logados
        const sessionId = await generateSessionId();
        
        // Obter device fingerprint
        const deviceFingerprint = await getCurrentFingerprint();
        
        // Preparar dados do evento (enriched with session/device/utm)
        const enrichment = getAnalyticsEnrichment();
        const eventPayload = {
          seller_id: sellerIdForAnalytics, // ID do vendedor para analytics
          event_type: eventData.event_type,
          product_id: eventData.product_id || null,
          event_data: {
            ...eventData.event_data,
            ...enrichment,
            platform: Platform.OS,
            app_version: "1.0.0",
            user_type: profile.user_type, // Tipo do usuário que rastreou
            user_id: user.id, // ID do usuário que rastreou
            // Dados de valor para analytics
            product_price: eventData.product_price || null,
            order_value: eventData.order_value || null,
            quantity: eventData.quantity || 1
          },
          session_id: sessionId,
          user_agent: `${Platform.OS} mobile app`,
          ip_address: null, // Será preenchido pelo Supabase automaticamente
          created_at: new Date().toISOString(),
          // Campos de consentimento para usuários logados
          consent_given: true, // Usuários logados consentem implicitamente
          consent_timestamp: new Date().toISOString(),
          // Device fingerprint para cross-device tracking
          device_fingerprint: deviceFingerprint.fingerprint
        };

        // Inserir evento na tabela analytics_events (sem .select() para evitar 403 na política SELECT ao retornar a linha)
        const { error } = await supabase
          .from('analytics_events')
          .insert(eventPayload);

        if (error) {
          // Tratar 401/403 (não autorizado / proibido por RLS) silenciosamente
          const isAuthError = error.code === 'PGRST301' || error.message?.includes('401') || error.message?.includes('403') || error.message?.includes('Forbidden');
          if (isAuthError) {
            if (__DEV__) {
              console.warn("⚠️ Erro ao inserir evento de analytics (RLS):", error.message);
            }
            return {
              success: false,
              error: 'Analytics não rastreado (permissão)'
            };
          }
          if (__DEV__) {
            console.error("❌ Erro ao inserir evento de analytics:", error);
          }
          throw error;
        }

        if (__DEV__) {
          console.log("✅ Evento de analytics rastreado");
        }
        
        // ✅ INVALIDAÇÃO AUTOMÁTICA: Invalidar cache de analytics quando novo evento é rastreado
        queryClient.invalidateQueries({
          queryKey: ["seller", "analytics"]
        });
        queryClient.invalidateQueries({
          queryKey: ["seller", "analytics-pro"]
        });
        
        if (__DEV__) {
          console.log("🔄 Cache de analytics invalidado automaticamente");
        }
        
        return {
          success: true,
          event_id: undefined
        };

      } catch (error) {
        if (__DEV__) {
          console.error("❌ Erro no tracking de analytics:", error);
        }
        return {
          success: false,
          error: error instanceof Error ? error.message : 'Erro desconhecido'
        };
      }
    },
    onError: (error) => {
      if (__DEV__) {
        console.error("❌ Erro na mutation de analytics:", error);
      }
    }
  });

  // Função para verificar se evento deve ser rastreado (debounce)
  const shouldTrackEvent = useCallback((eventType: string, productId?: string, sellerId?: string) => {
    const now = Date.now();
    const eventKey = `${eventType}_${productId || ''}_${sellerId || ''}`;
    const lastTracked = lastTrackedEvents.current.get(eventKey);
    
    if (lastTracked && (now - lastTracked) < DEBOUNCE_TIME) {
      if (__DEV__) {
        console.log("⏭️ Skipping duplicate event:", eventKey);
      }
      return false;
    }
    
    lastTrackedEvents.current.set(eventKey, now);
    return true;
  }, [DEBOUNCE_TIME]);

  // Métodos específicos para cada tipo de evento
  const trackProductView = useCallback(async (productId: string, sellerId: string, additionalData?: SafeEventData) => {
    if (!shouldTrackEvent('product_view', productId, sellerId)) {
      if (__DEV__) {
        console.log("⏭️ [useAnalytics] Skipping duplicate product_view event");
      }
      return;
    }
    
    if (__DEV__) {
      console.log("👁️ [useAnalytics] Tracking product view:", {
        productId,
        sellerId,
        additionalData
      });
    }

    // CORREÇÃO: sellerId já é user_id (convertido em ProductDetailsPage)
    // Não precisamos buscar seller_profile novamente
    // Mas vamos validar se é realmente um user_id válido
    try {
      // Verificar se sellerId é um user_id válido (opcional, para debug)
      if (__DEV__) {
        const { data: user, error: userError } = await supabase
          .from('users')
          .select('id, user_type')
          .eq('id', sellerId)
          .maybeSingle();

        if (userError && userError.code !== 'PGRST116' && userError.code !== '406') {
          console.warn('⚠️ [useAnalytics] Erro ao validar user_id:', sellerId, userError.message);
        }

        if (user && user.user_type !== 'SELLER') {
          console.warn('⚠️ [useAnalytics] User não é um vendedor:', sellerId, user.user_type);
        }
      }

      // Inserir evento diretamente (sellerId já é user_id)
      return trackEvent.mutate({
        event_type: 'product_view',
        product_id: productId,
        seller_id: sellerId, // Já é user_id
        event_data: {
          ...additionalData
        }
      });
    } catch (error) {
      console.error('❌ [useAnalytics] Erro ao trackear product_view:', error);
      return;
    }
  }, [shouldTrackEvent, trackEvent]);

  const trackStoreView = useCallback(async (sellerId: string, additionalData?: SafeEventData) => {
    if (!shouldTrackEvent('store_view', undefined, sellerId)) {
      return;
    }
    
    if (__DEV__) {
      console.log("🏪 Tracking store view:", sellerId);
    }

    try {
      // Usar seller_profile.id diretamente (já corrigido)
      return trackEvent.mutate({
        event_type: 'store_view',
        seller_id: sellerId, // user.id ✅
        event_data: {
          ...additionalData
        }
      });
    } catch (error) {
      console.warn('⚠️ Error fetching seller profile:', error);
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

    if (__DEV__) {
      console.log("🛒 Tracking cart add:", productId, "seller:", sellerId, "qty:", quantity);
    }

    try {
      // Usar seller_profile.id diretamente (já corrigido)
      return trackEvent.mutate({
        event_type: 'cart_add',
        product_id: productId,
        seller_id: sellerId, // user.id ✅
        event_data: {
          quantity,
          ...additionalData
        }
      });
    } catch (error) {
      console.warn('⚠️ Error fetching seller profile:', error);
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

    if (__DEV__) {
      console.log("📋 Tracking order review for seller:", sellerId, "data:", orderData);
    }

    if (!shouldTrackEvent('order_review', undefined, sellerId)) {
      return;
    }

    try {
      // Usar seller_profile.id diretamente (já corrigido)
      return trackEvent.mutate({
        event_type: 'order_review',
        seller_id: sellerId, // user.id ✅
        event_data: {
          order_data: orderData
        }
      });
    } catch (error) {
      console.warn('⚠️ Error tracking order review:', error);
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

    if (__DEV__) {
      console.log("💰 Tracking sale:", orderId, "seller:", sellerId, "total:", total, "data:", additionalData);
    }

    if (!shouldTrackEvent('sale', orderId, sellerId)) {
      return;
    }

    try {
      // Usar seller_profile.id diretamente (já corrigido)
      return trackEvent.mutate({
        event_type: 'sale',
        seller_id: sellerId, // user.id ✅
        event_data: {
          order_id: orderId,
          total,
          ...additionalData
        }
      });
    } catch (error) {
      console.warn('⚠️ Error tracking sale:', error);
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
