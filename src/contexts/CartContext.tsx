import React, { createContext, useContext, useState, useEffect, useCallback, useRef } from 'react';
import { useAnalyticsUnified } from '../hooks/analytics/use-analytics-unified';
import { useCanTrackMetaPixel } from '../hooks/analytics/use-can-track-meta-pixel';
import { supabase } from '../lib/supabase';
import { trackMetaPixelEvent } from '../utils/meta-pixel';
import { useAuth } from './AuthContext';
import { useCartSync, mergeCartItems } from '@hooks/cart/use-cart-sync';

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
  sellerId: string; // seller_profiles.id (NOT auth.users.id)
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

  const { user } = useAuth();
  const {
    fetchServerItems,
    syncToServer,
    upsertItem,
    removeItem: removeServerItem,
    clearServerCart,
    recoverCart,
  } = useCartSync(user?.id);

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
        .maybeSingle();

      if (error || !product || !product.seller_id) {
        console.warn('⚠️ Produto não encontrado para analytics:', productId);
        return null;
      }

      // Buscar o user_id do seller_profile
      const { data: sellerProfile, error: sellerError } = await supabase
        .from('seller_profiles')
        .select('user_id')
        .eq('id', product.seller_id)
        .maybeSingle();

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
      const sellerId = await getSellerIdFromProduct(item.productId);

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
    } catch (error) {
      // Não quebra o fluxo se analytics falhar
    }
  }, [trackEvent, getSellerIdFromProduct]);

  const hasRunMerge = useRef(false);

  // Reset merge flag on logout so re-login triggers merge again
  useEffect(() => {
    if (!user) {
      hasRunMerge.current = false;
    }
  }, [user]);

  useEffect(() => {
    if (!user || hasRunMerge.current) return;
    hasRunMerge.current = true;

    const runMerge = async () => {
      try {
        const serverItems = await fetchServerItems();
        const merged = mergeCartItems(cartItems, serverItems);
        setCartItems(merged);
        // localStorage is updated by the existing effect on cartItems change
        await syncToServer(merged);
      } catch (err) {
        console.error('Cart merge failed:', err);
      }
    };

    runMerge();
  }, [user]);

  // Recovery flow: restore cart from recovery token in URL
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const recoveryToken = params.get('recover');
    if (!recoveryToken) return;

    const recover = async () => {
      const { items: recoveredItems, userId: cartOwnerId } = await recoverCart(recoveryToken);

      if (recoveredItems.length === 0) {
        window.history.replaceState({}, '', window.location.pathname);
        return;
      }

      if (!user) {
        window.location.href = `/login?redirect=${encodeURIComponent(window.location.pathname + window.location.search)}`;
        return;
      }

      if (user.id !== cartOwnerId) {
        window.history.replaceState({}, '', window.location.pathname);
        alert('Este link de recuperação pertence a outra conta. Faça login com a conta correta para recuperar seu carrinho.');
        return;
      }

      setCartItems(recoveredItems);
      window.history.replaceState({}, '', window.location.pathname);
    };

    recover();
  }, [user, recoverCart]);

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
    let isNewItem = true;
    let finalQuantity = 1;

    setCartItems(prevItems => {
      const existingItem = prevItems.find(i => i.id === itemId);
      if (existingItem) {
        isNewItem = false;
        finalQuantity = existingItem.quantity + 1;
        return prevItems.map(i =>
          i.id === itemId ? { ...i, quantity: i.quantity + 1 } : i
        );
      }
      finalQuantity = 1;
      return [...prevItems, { ...item, id: itemId, quantity: 1 }];
    });

    // Tracking fora do updater para evitar side-effects em renders duplos (StrictMode)
    trackCartAdd(item, 1, isNewItem);
    trackMetaPixelEvent(canTrackMetaPixel, 'AddToCart', {
      content_ids: [item.productId],
      content_type: 'product',
      value: item.price,
      currency: 'BRL',
      num_items: 1,
    });

    // Server sync (fire-and-forget) — quantity captured inside setCartItems updater
    if (user) {
      upsertItem({ ...item, id: itemId, quantity: finalQuantity }).catch(console.error);
    }

    setIsCartOpen(true);
  }, [trackCartAdd, canTrackMetaPixel, user, upsertItem]);

  const removeFromCart = useCallback((itemId: string) => {
    let itemToRemove: CartItem | undefined;

    setCartItems(prevItems => {
      itemToRemove = prevItems.find(item => item.id === itemId);
      return prevItems.filter(item => item.id !== itemId);
    });

    // Tracking fora do updater
    if (itemToRemove) {
      trackCartRemove(itemToRemove, 'removed');
    }

    // Server sync (fire-and-forget)
    if (user && itemToRemove) {
      removeServerItem(itemToRemove).catch(console.error);
    }
  }, [trackCartRemove, user, removeServerItem]);

  const updateQuantity = useCallback((itemId: string, quantity: number) => {
    if (quantity < 1) return;

    let removedItem: (CartItem & { quantity: number }) | undefined;

    setCartItems(prevItems =>
      prevItems.map(item => {
        if (item.id === itemId) {
          if (item.quantity > quantity) {
            removedItem = { ...item, quantity: item.quantity - quantity };
          }
          return { ...item, quantity };
        }
        return item;
      })
    );

    // Tracking fora do updater
    if (removedItem) {
      trackCartRemove(removedItem, 'quantity_decreased');
    }

    // Server sync (fire-and-forget)
    if (user) {
      const item = cartItems.find(i => i.id === itemId);
      if (item) {
        upsertItem({ ...item, quantity }).catch(console.error);
      }
    }
  }, [trackCartRemove, user, cartItems, upsertItem]);

  const clearCart = useCallback(() => {
    setCartItems([]);
    setCheckoutScopeState(null);
    if (user) {
      clearServerCart().catch(console.error);
    }
  }, [user, clearServerCart]);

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
    if (
      allIdsFromSameSellers.length > checkoutScope.length &&
      JSON.stringify(allIdsFromSameSellers.sort()) !== JSON.stringify([...checkoutScope].sort())
    ) {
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

