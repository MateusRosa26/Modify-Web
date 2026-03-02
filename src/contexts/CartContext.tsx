import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { useAnalyticsUnified } from '../hooks/analytics/use-analytics-unified';
import { useCanTrackMetaPixel } from '../hooks/analytics/use-can-track-meta-pixel';
import { supabase } from '../lib/supabase';
import { trackMetaPixelEvent } from '../utils/meta-pixel';

export interface CartItem {
  id: string; // unique identifier: productId-color-size
  productId: string;
  name: string;
  price: number;
  image: string;
  color: {
    name: string;
    hex: string;
  };
  size: string;
  quantity: number;
  sellerName: string;
}

interface CartContextType {
  cartItems: CartItem[];
  addToCart: (item: Omit<CartItem, 'quantity' | 'id'>) => void;
  removeFromCart: (itemId: string) => void;
  updateQuantity: (itemId: string, quantity: number) => void;
  clearCart: () => void;
  setCheckoutScope: (itemIds: string[] | null) => void;
  /** Itens considerados no checkout: quando há escopo (uma loja), só esses; senão todo o carrinho. */
  checkoutItems: CartItem[];
  totalItems: number;
  totalPrice: number;
  checkoutTotalItems: number;
  checkoutTotalPrice: number;
  isCartOpen: boolean;
  setIsCartOpen: (isOpen: boolean) => void;
}

const CartContext = createContext<CartContextType | undefined>(undefined);

// Função helper para carregar carrinho do localStorage de forma síncrona
const loadCartFromStorage = (): CartItem[] => {
  try {
    const savedCart = localStorage.getItem('modify_cart');
    if (savedCart) {
      const parsed = JSON.parse(savedCart);
      // Validar que é um array
      if (Array.isArray(parsed)) {
        return parsed;
      }
    }
  } catch (error) {
    console.error('Failed to load cart from localStorage:', error);
  }
  return [];
};

export const CartProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  // Inicializar estado diretamente do localStorage
  const [cartItems, setCartItems] = useState<CartItem[]>(() => loadCartFromStorage());
  const [isCartOpen, setIsCartOpen] = useState(false);
  /** IDs dos itens que estão no fluxo de checkout (uma loja por vez). null = todo o carrinho. */
  const [checkoutScope, setCheckoutScopeState] = useState<string[] | null>(null);
  
  // Hook de analytics unificado
  // IMPORTANTE: Hook deve ser sempre chamado (regra dos hooks do React)
  // Se falhar, as funções que usam trackEvent terão fallback
  const analytics = useAnalyticsUnified();
  const canTrackMetaPixel = useCanTrackMetaPixel();
  const trackEvent = analytics?.trackEvent || (() => {
    // Fallback silencioso se analytics não estiver disponível
    if (__DEV__) {
      console.warn('⚠️ [CartProvider] Analytics não disponível para tracking');
    }
  });

  // Função helper para buscar seller_id do produto (não bloqueia o fluxo)
  const getSellerIdFromProduct = useCallback(async (productId: string): Promise<string | null> => {
    try {
      // Buscar seller_id do produto
      const { data: product, error } = await supabase
        .from('products')
        .select('seller_id')
        .eq('id', productId)
        .single();

      if (error || !product || !product.seller_id) {
        console.warn('⚠️ Produto não encontrado para analytics:', productId);
        return null;
      }

      // Buscar o user_id do seller_profile
      const { data: sellerProfile, error: sellerError } = await supabase
        .from('seller_profiles')
        .select('user_id')
        .eq('id', product.seller_id)
        .single();

      if (sellerError || !sellerProfile) {
        console.warn('⚠️ Seller profile não encontrado para analytics:', product.seller_id);
        return null;
      }

      return sellerProfile.user_id;
    } catch (error) {
      console.warn('⚠️ Erro ao buscar seller_id para analytics:', error);
      return null;
    }
  }, []);

  // Função helper para trackear cart_add (não bloqueia o fluxo)
  const trackCartAdd = useCallback(async (item: Omit<CartItem, 'quantity' | 'id'>, quantity: number = 1, isNewItem: boolean = true) => {
    if (!trackEvent) {
      // Analytics não disponível, continuar sem tracking
      return;
    }

    try {
      const sellerId = await getSellerIdFromProduct(item.productId);
      
      if (!sellerId) {
        console.warn('⚠️ Tracking cart_add sem seller_id para produto:', item.productId);
      }

      trackEvent({
        event_type: 'cart_add',
        product_id: item.productId,
        seller_id: sellerId || undefined,
        event_data: {
          quantity: quantity,
          price: item.price,
          total: item.price * quantity,
          is_new_item: isNewItem,
          color: item.color.name,
          size: item.size
        }
      });
    } catch (error) {
      // Não quebra o fluxo se analytics falhar
      console.error('❌ Erro ao trackear cart_add:', error);
    }
  }, [trackEvent, getSellerIdFromProduct]);

  // Função helper para trackear cart_remove (não bloqueia o fluxo)
  const trackCartRemove = useCallback(async (item: CartItem, reason?: string) => {
    if (!trackEvent) {
      // Analytics não disponível, continuar sem tracking
      return;
    }

    try {
      console.log('🛒 [CartContext] Trackeando cart_remove:', {
        productId: item.productId,
        reason: reason || 'user_action',
        quantity: item.quantity
      });

      const sellerId = await getSellerIdFromProduct(item.productId);
      
      if (!sellerId) {
        // Se não conseguir buscar seller_id, ainda tenta trackear sem ele
        // O sistema de analytics pode tentar buscar automaticamente
        console.warn('⚠️ Tracking cart_remove sem seller_id para produto:', item.productId);
      }

      trackEvent({
        event_type: 'cart_remove',
        product_id: item.productId,
        seller_id: sellerId || undefined,
        event_data: {
          quantity: item.quantity,
          price: item.price,
          total: item.price * item.quantity,
          reason: reason || 'user_action',
          color: item.color.name,
          size: item.size
        }
      });

      console.log('✅ [CartContext] cart_remove trackeado com sucesso');
    } catch (error) {
      // Não quebra o fluxo se analytics falhar
      console.error('❌ Erro ao trackear cart_remove:', error);
    }
  }, [trackEvent, getSellerIdFromProduct]);

  // Sincronizar com localStorage quando outras abas mudarem o carrinho
  useEffect(() => {
    const handleStorageChange = (e: StorageEvent) => {
      if (e.key === 'modify_cart' && e.newValue) {
        try {
          const newCart = JSON.parse(e.newValue);
          if (Array.isArray(newCart)) {
            setCartItems(newCart);
          }
        } catch (error) {
          console.error('Failed to parse cart from storage event:', error);
        }
      }
    };

    window.addEventListener('storage', handleStorageChange);
    return () => window.removeEventListener('storage', handleStorageChange);
  }, []);

  // Save cart to localStorage whenever it changes
  useEffect(() => {
    try {
      localStorage.setItem('modify_cart', JSON.stringify(cartItems));
    } catch (error) {
      console.error('Failed to save cart to localStorage:', error);
      // Se o localStorage estiver cheio, tentar limpar dados antigos
      if (error instanceof DOMException && error.code === 22) {
        console.warn('LocalStorage is full. Consider clearing old data.');
      }
    }
  }, [cartItems]);

  const addToCart = useCallback((item: Omit<CartItem, 'quantity' | 'id'>) => {
    const itemId = `${item.productId}-${item.color.name}-${item.size}`;
    
    setCartItems(prevItems => {
      const existingItem = prevItems.find(i => i.id === itemId);
      
      if (existingItem) {
        // Item já existe, aumenta quantidade
        const newQuantity = existingItem.quantity + 1;
        // Trackear adição (quantidade aumentada)
        trackCartAdd(item, 1, false);
        trackMetaPixelEvent(canTrackMetaPixel, 'AddToCart', {
          content_ids: [item.productId],
          content_type: 'product',
          value: item.price,
          currency: 'BRL',
          num_items: 1,
        });

        return prevItems.map(i =>
          i.id === itemId ? { ...i, quantity: newQuantity } : i
        );
      }

      // Item novo, adiciona ao carrinho
      // Trackear adição (item novo)
      trackCartAdd(item, 1, true);
      trackMetaPixelEvent(canTrackMetaPixel, 'AddToCart', {
        content_ids: [item.productId],
        content_type: 'product',
        value: item.price,
        currency: 'BRL',
        num_items: 1,
      });

      return [...prevItems, { ...item, id: itemId, quantity: 1 }];
    });

    setIsCartOpen(true);
  }, [trackCartAdd, canTrackMetaPixel]);

  const removeFromCart = useCallback((itemId: string) => {
    console.log('🛒 [CartContext] removeFromCart chamado:', itemId);
    
    setCartItems(prevItems => {
      // Encontrar o item antes de remover para tracking
      const itemToRemove = prevItems.find(item => item.id === itemId);
      
      console.log('🛒 [CartContext] Item encontrado para remover:', itemToRemove ? 'SIM' : 'NÃO');
      
      // Trackear remoção (não bloqueia o fluxo)
      if (itemToRemove) {
        trackCartRemove(itemToRemove, 'removed');
      } else {
        console.warn('⚠️ [CartContext] Item não encontrado para tracking:', itemId);
      }
      
      // Remover o item (lógica original)
      return prevItems.filter(item => item.id !== itemId);
    });
  }, [trackCartRemove]);

  const updateQuantity = useCallback((itemId: string, quantity: number) => {
    if (quantity < 1) return;
    
    console.log('🛒 [CartContext] updateQuantity chamado:', { itemId, quantity });
    
    setCartItems(prevItems => {
      const updatedItems = prevItems.map(item => {
        if (item.id === itemId) {
          // Se quantidade diminuiu, trackear como remoção parcial
          if (item.quantity > quantity) {
            const quantityRemoved = item.quantity - quantity;
            console.log('🛒 [CartContext] Quantidade diminuiu, trackeando remoção parcial:', {
              itemId,
              quantidadeAnterior: item.quantity,
              quantidadeNova: quantity,
              quantidadeRemovida: quantityRemoved
            });
            
            // Trackear remoção parcial (não bloqueia o fluxo)
            trackCartRemove(
              { ...item, quantity: quantityRemoved },
              'quantity_decreased'
            );
          }
          return { ...item, quantity };
        }
        return item;
      });
      
      return updatedItems;
    });
  }, [trackCartRemove]);

  const clearCart = useCallback(() => {
    setCartItems([]);
    setCheckoutScopeState(null);
  }, []);

  const setCheckoutScope = useCallback((itemIds: string[] | null) => {
    setCheckoutScopeState(itemIds);
  }, []);

  // Quando o carrinho ganha mais itens do mesmo vendedor que o escopo atual, incluir no checkout (cotação com todos os itens da loja)
  useEffect(() => {
    if (checkoutScope === null || checkoutScope.length === 0 || cartItems.length === 0) return;
    const itemsInScope = cartItems.filter((item) => checkoutScope.includes(item.id));
    if (itemsInScope.length === 0) return;
    const sellerNamesInScope = new Set(itemsInScope.map((i) => i.sellerName));
    const allIdsFromSameSellers = cartItems
      .filter((i) => sellerNamesInScope.has(i.sellerName))
      .map((i) => i.id);
    if (allIdsFromSameSellers.length > checkoutScope.length) {
      setCheckoutScopeState(allIdsFromSameSellers);
    }
  }, [cartItems, checkoutScope]);

  const totalItems = cartItems.reduce((sum, item) => sum + item.quantity, 0);
  const totalPrice = cartItems.reduce((sum, item) => sum + (item.price * item.quantity), 0);

  const checkoutItems =
    checkoutScope === null
      ? cartItems
      : cartItems.filter((item) => checkoutScope.includes(item.id));
  const checkoutTotalItems = checkoutItems.reduce((sum, item) => sum + item.quantity, 0);
  const checkoutTotalPrice = checkoutItems.reduce((sum, item) => sum + item.price * item.quantity, 0);

  return (
    <CartContext.Provider value={{
      cartItems,
      addToCart,
      removeFromCart,
      updateQuantity,
      clearCart,
      setCheckoutScope,
      checkoutItems,
      totalItems,
      totalPrice,
      checkoutTotalItems,
      checkoutTotalPrice,
      isCartOpen,
      setIsCartOpen
    }}>
      {children}
    </CartContext.Provider>
  );
};

export const useCart = () => {
  const context = useContext(CartContext);
  if (context === undefined) {
    throw new Error('useCart must be used within a CartProvider');
  }
  return context;
};

