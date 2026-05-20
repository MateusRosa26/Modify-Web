import React, { createContext, useContext, useState, useEffect, useCallback, useRef } from 'react';
import { useAnalyticsUnified } from '../hooks/analytics/use-analytics-unified';
import { useCanTrackMetaPixel } from '../hooks/analytics/use-can-track-meta-pixel';
import { supabase } from '../lib/supabase';
import { trackMetaPixelEvent } from '../utils/meta-pixel';
import { useAuth } from './AuthContext';
import { useCartSync } from '@hooks/cart/use-cart-sync';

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
  sku?: string | null;
}

interface CartContextType {
  cartItems: CartItem[];
  addToCart: (item: Omit<CartItem, 'quantity' | 'id'>, options?: { skipDrawer?: boolean }) => void;
  removeFromCart: (itemId: string) => void;
  updateQuantity: (itemId: string, quantity: number) => void;
  clearCart: () => void;
  setCheckoutScope: (itemIds: string[] | null) => void;
  clearCheckoutItems: () => void;
  /** Itens considerados no checkout: quando há escopo (uma loja), só esses; senão todo o carrinho. */
  checkoutItems: CartItem[];
  totalItems: number;
  totalPrice: number;
  checkoutTotalItems: number;
  checkoutTotalPrice: number;
  isLoading: boolean;
  isCartOpen: boolean;
  setIsCartOpen: (isOpen: boolean) => void;
}

const CartContext = createContext<CartContextType | undefined>(undefined);

const CART_CACHE_KEY = 'modify_cart';
const SHIPPING_SELECTION_KEY = 'modify:shipping-selection';

const readCartCache = (): CartItem[] => {
  try {
    const raw = localStorage.getItem(CART_CACHE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch { return []; }
};

const writeCartCache = (items: CartItem[]) => {
  try {
    localStorage.setItem(CART_CACHE_KEY, JSON.stringify(items));
  } catch (error) {
    console.error('Failed to write cart cache:', error);
  }
};

const clearCartStorage = () => {
  try {
    localStorage.removeItem(CART_CACHE_KEY);
    localStorage.removeItem(SHIPPING_SELECTION_KEY);
    sessionStorage.removeItem('modify_cart_merged');
  } catch { /* ignore */ }
};

export const CartProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  // Inicializar estado do cache local para exibição instantânea
  const [cartItems, setCartItems] = useState<CartItem[]>(() => readCartCache());
  const [isLoading, setIsLoading] = useState(false);
  const [isCartOpen, setIsCartOpen] = useState(false);
  /** IDs dos itens que estão no fluxo de checkout (uma loja por vez). null = todo o carrinho. */
  const [checkoutScope, setCheckoutScopeState] = useState<string[] | null>(null);

  const { user } = useAuth();
  const {
    fetchServerItems,
    upsertItem,
    removeItem: removeServerItem,
    clearServerCart,
    addLocalItemsToServer,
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
    const { data: product, error } = await supabase
      .from('products')
      .select('seller_id')
      .eq('id', productId)
      .maybeSingle();

    if (error || !product?.seller_id) {
      console.warn('Produto não encontrado para analytics:', productId);
      return null;
    }

    return product.seller_id; // já é seller_profiles.id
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

  const prevUserRef = useRef<string | null | undefined>(undefined);
  const hasRunInitialFetch = useRef(false);

  // === LOGOUT: clear everything ===
  useEffect(() => {
    if (!user && prevUserRef.current) {
      setCartItems([]);
      setCheckoutScopeState(null);
      clearCartStorage();
      hasRunInitialFetch.current = false;
    }
    prevUserRef.current = user?.id ?? null;
  }, [user]);

  // === LOGIN: fetch from server (source of truth) ===
  useEffect(() => {
    if (!user || hasRunInitialFetch.current) return;
    hasRunInitialFetch.current = true;

    const loadServerCart = async () => {
      setIsLoading(true);
      try {
        const serverItems = await fetchServerItems();
        const localItems = cartItems; // may have anonymous session items

        if (localItems.length > 0) {
          // Anonymous → Login: add local items to server, never subtract
          const { merged } = await addLocalItemsToServer(localItems, serverItems);
          setCartItems(merged);
          writeCartCache(merged);
        } else {
          setCartItems(serverItems);
          writeCartCache(serverItems);
        }
      } catch (err) {
        console.error('Failed to load server cart:', err);
      } finally {
        setIsLoading(false);
      }
    };

    loadServerCart();
  }, [user]); // eslint-disable-line react-hooks/exhaustive-deps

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

  const addToCart = useCallback((item: Omit<CartItem, 'quantity' | 'id'>, options?: { skipDrawer?: boolean }) => {
    const itemId = `${item.productId}-${item.color.name}-${item.size}`;
    let isNewItem = true;
    let finalQuantity = 1;

    // Snapshot for rollback
    const snapshot = cartItems;

    // Optimistic update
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

    // Tracking (non-blocking)
    trackCartAdd(item, 1, isNewItem);
    trackMetaPixelEvent(canTrackMetaPixel, 'AddToCart', {
      content_ids: [item.productId],
      content_type: 'product',
      value: item.price,
      currency: 'BRL',
      num_items: 1,
    });

    // Server sync — only for logged-in users
    if (user) {
      const cartItem: CartItem = { ...item, id: itemId, quantity: finalQuantity };
      upsertItem(cartItem).then(result => {
        if (result.success) {
          setCartItems(current => {
            writeCartCache(current);
            return current;
          });
        } else {
          console.error('[Cart] addToCart server sync failed:', result.error);
          setCartItems(snapshot);
        }
      });
    }

    if (!options?.skipDrawer) {
      setIsCartOpen(true);
    }
  }, [cartItems, trackCartAdd, canTrackMetaPixel, user, upsertItem]);

  const removeFromCart = useCallback((itemId: string) => {
    const snapshot = cartItems;
    const itemToRemove = cartItems.find(item => item.id === itemId);

    setCartItems(prevItems => prevItems.filter(item => item.id !== itemId));

    if (itemToRemove) {
      trackCartRemove(itemToRemove, 'removed');
    }

    if (user && itemToRemove) {
      removeServerItem(itemToRemove).then(result => {
        if (result.success) {
          setCartItems(current => {
            writeCartCache(current);
            return current;
          });
        } else {
          console.error('[Cart] removeFromCart server sync failed:', result.error);
          setCartItems(snapshot);
        }
      });
    }
  }, [cartItems, trackCartRemove, user, removeServerItem]);

  const updateQuantity = useCallback((itemId: string, quantity: number) => {
    if (quantity < 1) return;

    const snapshot = cartItems;
    const item = cartItems.find(i => i.id === itemId);
    if (!item) return;

    let removedItem: (CartItem & { quantity: number }) | undefined;
    if (item.quantity > quantity) {
      removedItem = { ...item, quantity: item.quantity - quantity };
    }

    setCartItems(prevItems =>
      prevItems.map(i => i.id === itemId ? { ...i, quantity } : i)
    );

    if (removedItem) {
      trackCartRemove(removedItem, 'quantity_decreased');
    }

    if (user) {
      upsertItem({ ...item, quantity }).then(result => {
        if (result.success) {
          setCartItems(current => {
            writeCartCache(current);
            return current;
          });
        } else {
          console.error('[Cart] updateQuantity server sync failed:', result.error);
          setCartItems(snapshot);
        }
      });
    }
  }, [cartItems, trackCartRemove, user, upsertItem]);

  const clearCart = useCallback(() => {
    const snapshot = cartItems;

    setCartItems([]);
    setCheckoutScopeState(null);

    if (user) {
      clearServerCart().then(result => {
        if (result.success) {
          writeCartCache([]);
        } else {
          console.error('[Cart] clearCart server sync failed:', result.error);
          setCartItems(snapshot);
        }
      });
    }
  }, [cartItems, user, clearServerCart]);

  const setCheckoutScope = useCallback((itemIds: string[] | null) => {
    setCheckoutScopeState(itemIds);
  }, []);

  const clearCheckoutItems = useCallback(() => {
    if (checkoutScope === null || checkoutScope.length === 0) {
      setCheckoutScopeState(null);
      return;
    }
    const idsToRemove = new Set(checkoutScope);
    const itemsToRemove = cartItems.filter(item => idsToRemove.has(item.id));
    const remaining = cartItems.filter(item => !idsToRemove.has(item.id));

    setCartItems(remaining);
    setCheckoutScopeState(null);

    if (user) {
      // Best-effort server cleanup post-checkout. Do NOT roll back on
      // individual failures — the order is paid, the items are "spent",
      // and rolling the cart back would show items the user already bought.
      Promise.all(
        itemsToRemove.map(item =>
          removeServerItem(item).catch(err => {
            console.error('[Cart] clearCheckoutItems server sync failed:', err);
          })
        )
      ).then(() => writeCartCache(remaining));
    } else {
      writeCartCache(remaining);
    }
  }, [cartItems, checkoutScope, user, removeServerItem]);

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
      clearCheckoutItems,
      checkoutItems,
      totalItems,
      totalPrice,
      checkoutTotalItems,
      checkoutTotalPrice,
      isLoading,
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

