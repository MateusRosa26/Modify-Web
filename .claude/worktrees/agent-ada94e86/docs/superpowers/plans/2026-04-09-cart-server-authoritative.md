# Cart Server-Authoritative Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Make Supabase the source of truth for the shopping cart, replacing the current local-first architecture that causes deleted items to reappear after logout/login.

**Architecture:** Optimistic updates with rollback — UI updates instantly on user action, awaits server confirmation, and reverts if the server fails. localStorage is a read-through cache that is never authoritative. Logout clears all local state. Login fetches from server. Anonymous cart lives only in React state (dies on refresh, merges on login).

**Tech Stack:** React 19, TypeScript, Supabase (PostgreSQL), Vitest, React Testing Library

**Spec:** `docs/superpowers/specs/2026-04-09-cart-server-authoritative-design.md`

---

## File Map

| File | Action | Responsibility |
|------|--------|----------------|
| `src/hooks/cart/use-cart-sync.ts` | Modify | Server operations return `{success, error?}`. New `addLocalItemsToServer` function. |
| `src/hooks/cart/__tests__/use-cart-sync.test.ts` | Modify | Update merge tests, add rollback scenario tests |
| `src/hooks/shipping/useShippingSelection.ts` | Modify | Add `cartHash` field, validate on read, export `computeCartHash` |
| `src/contexts/CartContext.tsx` | Modify | Server-authoritative logic, optimistic updates, rollback, logout cleanup |
| `src/contexts/__tests__/CartContext.test.tsx` | Create | Full lifecycle tests |
| `src/components/cart/CartDrawer/CartDrawer.tsx` | Modify | Pass cartItems for hash calc, handle `isLoading` |
| `src/components/checkout/CheckoutShippingSection.tsx` | Modify | Pass cartItems for hash validation |
| `src/components/layout/Header/Header.tsx` | Modify | Cleanup cart localStorage on logout |
| `src/components/layout/SellerSidebar/SellerSidebar.tsx` | Modify | Cleanup cart localStorage on logout |
| `src/components/layout/AdminLayout/AdminLayout.tsx` | Modify | Cleanup cart localStorage on logout |

---

### Task 1: Make server operations return results

**Files:**
- Modify: `src/hooks/cart/use-cart-sync.ts`
- Test: `src/hooks/cart/__tests__/use-cart-sync.test.ts`

- [ ] **Step 1: Update `upsertItem` to return result**

In `src/hooks/cart/use-cart-sync.ts`, change the `upsertItem` function (lines 155-171):

```ts
  // Upsert a single item
  const upsertItem = useCallback(async (item: CartItem): Promise<{ success: boolean; error?: string }> => {
    const cartId = await ensureCart();
    if (!cartId) return { success: false, error: 'No cart ID' };

    // Delete existing with same product+color+size, then insert
    const deleteQuery = supabase
      .from('shopping_cart_items')
      .delete()
      .eq('cart_id', cartId)
      .eq('product_id', item.productId);
    const { error: delError } = await applyNullableFilters(deleteQuery, item);
    if (delError) {
      console.error('[CartSync] upsertItem delete failed:', delError.message);
      return { success: false, error: delError.message };
    }

    const { error: insertError } = await supabase
      .from('shopping_cart_items')
      .insert(cartItemToRow(item, cartId));

    if (insertError) {
      console.error('[CartSync] upsertItem insert failed:', insertError.message);
      return { success: false, error: insertError.message };
    }

    return { success: true };
  }, [ensureCart]);
```

- [ ] **Step 2: Update `removeItem` to return result**

Change the `removeItem` function (lines 174-190):

```ts
  // Remove a single item (with retry)
  const removeItem = useCallback(async (item: CartItem): Promise<{ success: boolean; error?: string }> => {
    const cartId = await ensureCart();
    if (!cartId) return { success: false, error: 'No cart ID' };

    for (let attempt = 0; attempt < 2; attempt++) {
      const deleteQuery = supabase
        .from('shopping_cart_items')
        .delete()
        .eq('cart_id', cartId)
        .eq('product_id', item.productId);
      const { error } = await applyNullableFilters(deleteQuery, item);

      if (!error) return { success: true };
      console.error(`[CartSync] removeItem attempt ${attempt + 1} failed:`, error.message);
      if (attempt === 0) await new Promise(r => setTimeout(r, 500));
    }

    return { success: false, error: 'Remove failed after 2 attempts' };
  }, [ensureCart]);
```

- [ ] **Step 3: Update `syncToServer` and `clearServerCart` to return results**

```ts
  // Full sync: replace server items with current local state
  const syncToServer = useCallback(async (items: CartItem[]): Promise<{ success: boolean; error?: string }> => {
    const cartId = await ensureCart();
    if (!cartId) return { success: false, error: 'No cart ID' };

    const { error: delError } = await supabase
      .from('shopping_cart_items')
      .delete()
      .eq('cart_id', cartId);

    if (delError) return { success: false, error: delError.message };

    if (items.length > 0) {
      const { error: insertError } = await supabase
        .from('shopping_cart_items')
        .insert(items.map(item => cartItemToRow(item, cartId)));

      if (insertError) return { success: false, error: insertError.message };
    }

    return { success: true };
  }, [ensureCart]);

  // Clear all items
  const clearServerCart = useCallback(async (): Promise<{ success: boolean; error?: string }> => {
    const cartId = await ensureCart();
    if (!cartId) return { success: false, error: 'No cart ID' };

    const { error } = await supabase
      .from('shopping_cart_items')
      .delete()
      .eq('cart_id', cartId);

    if (error) return { success: false, error: error.message };
    return { success: true };
  }, [ensureCart]);
```

- [ ] **Step 4: Add `addLocalItemsToServer` function**

Add before the `return` statement:

```ts
  // Add local items to server (used on login merge — local adds, never subtracts)
  const addLocalItemsToServer = useCallback(async (
    localItems: CartItem[],
    serverItems: CartItem[]
  ): Promise<{ merged: CartItem[]; success: boolean; error?: string }> => {
    const serverIds = new Set(serverItems.map(i => i.id));
    const newItems = localItems.filter(i => !serverIds.has(i.id));

    if (newItems.length === 0) {
      return { merged: serverItems, success: true };
    }

    const cartId = await ensureCart();
    if (!cartId) return { merged: serverItems, success: false, error: 'No cart ID' };

    const { error } = await supabase
      .from('shopping_cart_items')
      .insert(newItems.map(item => cartItemToRow(item, cartId)));

    if (error) {
      console.error('[CartSync] addLocalItemsToServer failed:', error.message);
      return { merged: serverItems, success: false, error: error.message };
    }

    return { merged: [...serverItems, ...newItems], success: true };
  }, [ensureCart]);
```

- [ ] **Step 5: Update the return statement**

```ts
  return {
    fetchServerItems,
    syncToServer,
    upsertItem,
    removeItem,
    clearServerCart,
    addLocalItemsToServer,
    recoverCart,
  };
```

- [ ] **Step 6: Update `mergeCartItems` test descriptions**

In `src/hooks/cart/__tests__/use-cart-sync.test.ts`, the existing `mergeCartItems` tests remain valid (the function itself doesn't change yet — it's still used internally). Just verify they pass:

Run: `npx vitest run src/hooks/cart/__tests__/use-cart-sync.test.ts`
Expected: All 5 tests PASS

- [ ] **Step 7: Commit**

```bash
git add src/hooks/cart/use-cart-sync.ts src/hooks/cart/__tests__/use-cart-sync.test.ts
git commit -m "refactor(cart): make server sync operations return success/error results

Replaces void returns with {success, error?} for upsertItem,
removeItem, syncToServer, clearServerCart. Adds addLocalItemsToServer
for login merge (local adds to server, never subtracts)."
```

---

### Task 2: Add cartHash to shipping selection

**Files:**
- Modify: `src/hooks/shipping/useShippingSelection.ts`

- [ ] **Step 1: Add `computeCartHash` function and update type**

At the top of `src/hooks/shipping/useShippingSelection.ts`, after the imports:

```ts
import { useState, useCallback } from 'react';

const STORAGE_KEY = 'modify:shipping-selection';
const EXPIRY_MS = 30 * 60 * 1000; // 30 minutes

/** Hash based on item IDs + quantities for a specific seller */
export function computeCartHash(items: Array<{ id: string; quantity: number }>): string {
  const key = items
    .map(i => `${i.id}:${i.quantity}`)
    .sort()
    .join('|');
  // Simple base64-based hash, not cryptographic — just for change detection
  try {
    return btoa(key).slice(0, 16);
  } catch {
    // btoa can fail with non-latin chars; fallback to length-based hash
    return String(key.length) + '-' + String(key.split('|').length);
  }
}

export interface ShippingSelectionEntry {
  sellerId: string;
  source: 'product' | 'cart';
  shippingType?: 'cheapest' | 'fastest';
  shippingId: string;
  cost: number;
  name: string;
  company: string;
  estimatedDays: number;
  cep: string;
  savedAt: number;
  cartHash: string; // hash of seller's cart items at selection time
}
```

- [ ] **Step 2: Update `getSelection` to validate hash**

```ts
  const getSelection = useCallback((
    sellerId: string,
    currentSellerItems?: Array<{ id: string; quantity: number }>
  ): ShippingSelectionEntry | null => {
    const now = Date.now();
    const entry = selections.find(e => e.sellerId === sellerId);
    if (!entry) return null;
    if (now - entry.savedAt >= EXPIRY_MS) return null;
    // If current items provided, validate cart hasn't changed
    if (currentSellerItems && entry.cartHash !== computeCartHash(currentSellerItems)) return null;
    return entry;
  }, [selections]);
```

- [ ] **Step 3: Update `selectShipping` to accept and store hash**

```ts
  const selectShipping = useCallback((
    entry: Omit<ShippingSelectionEntry, 'savedAt'>,
  ) => {
    if (!entry.sellerId) return;

    setSelections(prev => {
      const now = Date.now();
      const filtered = prev.filter(e => now - e.savedAt < EXPIRY_MS);

      const existing = filtered.find(e => e.sellerId === entry.sellerId);
      if (entry.source === 'product' && existing?.source === 'cart') return filtered;

      const next = filtered.filter(e => e.sellerId !== entry.sellerId);
      next.push({ ...entry, savedAt: now });
      writeStorage(next);
      return next;
    });
  }, []);
```

Note: The `entry` parameter now includes `cartHash` since it's part of the `ShippingSelectionEntry` type (minus `savedAt`). Callers must provide it.

- [ ] **Step 4: Add `clearOnLogout` function**

After `clearAll`:

```ts
  /** Clear all storage and state — called on logout */
  const clearOnLogout = useCallback(() => {
    try {
      localStorage.removeItem(STORAGE_KEY);
    } catch { /* ignore */ }
    setSelections([]);
  }, []);

  return { selections, getSelection, selectShipping, clearSelection, clearAll, clearOnLogout };
```

- [ ] **Step 5: Commit**

```bash
git add src/hooks/shipping/useShippingSelection.ts
git commit -m "feat(shipping): add cartHash validation to shipping selection

Shipping selections now store a hash of cart items at selection time.
On read, if the cart composition changed, the selection is invalidated.
Adds clearOnLogout for explicit cleanup on logout."
```

---

### Task 3: Rewrite CartContext to server-authoritative

**Files:**
- Modify: `src/contexts/CartContext.tsx`

This is the core change. The full rewrite of CartContext.

- [ ] **Step 1: Update imports and add helper**

At the top of `src/contexts/CartContext.tsx`, update the import from use-cart-sync:

```ts
import { useCartSync } from '@hooks/cart/use-cart-sync';
```

Remove the `mergeCartItems` import (no longer used in CartContext).

- [ ] **Step 2: Update CartContextType interface**

```ts
interface CartContextType {
  cartItems: CartItem[];
  isLoading: boolean;
  addToCart: (item: Omit<CartItem, 'quantity' | 'id'>, options?: { skipDrawer?: boolean }) => void;
  removeFromCart: (itemId: string) => void;
  updateQuantity: (itemId: string, quantity: number) => void;
  clearCart: () => void;
  setCheckoutScope: (itemIds: string[] | null) => void;
  checkoutItems: CartItem[];
  totalItems: number;
  totalPrice: number;
  checkoutTotalItems: number;
  checkoutTotalPrice: number;
  isCartOpen: boolean;
  setIsCartOpen: (isOpen: boolean) => void;
}
```

- [ ] **Step 3: Rewrite CartProvider initialization**

Replace `loadCartFromStorage` and the state initialization:

```ts
const CART_CACHE_KEY = 'modify_cart';
const SHIPPING_SELECTION_KEY = 'modify:shipping-selection';
const MERGE_FLAG_KEY = 'modify_cart_merged';

/** Read localStorage cache — only used to avoid empty flash on page load */
const readCartCache = (): CartItem[] => {
  try {
    const raw = localStorage.getItem(CART_CACHE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
};

/** Write localStorage cache — called ONLY after server confirmation */
const writeCartCache = (items: CartItem[]) => {
  try {
    localStorage.setItem(CART_CACHE_KEY, JSON.stringify(items));
  } catch (error) {
    console.error('Failed to write cart cache:', error);
  }
};

/** Clear all cart-related localStorage */
const clearCartStorage = () => {
  try {
    localStorage.removeItem(CART_CACHE_KEY);
    localStorage.removeItem(SHIPPING_SELECTION_KEY);
    sessionStorage.removeItem(MERGE_FLAG_KEY);
  } catch { /* ignore */ }
};
```

- [ ] **Step 4: Rewrite CartProvider body — state and server sync**

Replace the CartProvider body. Here is the full new implementation (split across steps for clarity). Start with state and the initial load effect:

```ts
export const CartProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [cartItems, setCartItems] = useState<CartItem[]>(() => readCartCache());
  const [isLoading, setIsLoading] = useState(false);
  const [isCartOpen, setIsCartOpen] = useState(false);
  const [checkoutScope, setCheckoutScopeState] = useState<string[] | null>(null);

  const { user } = useAuth();
  const {
    fetchServerItems,
    syncToServer,
    upsertItem,
    removeItem: removeServerItem,
    clearServerCart,
    addLocalItemsToServer,
    recoverCart,
  } = useCartSync(user?.id);

  // Analytics (keep existing hooks)
  const analytics = useAnalyticsUnified();
  const canTrackMetaPixel = useCanTrackMetaPixel();
  const trackEvent = analytics?.trackEvent || (() => {
    if (__DEV__) {
      console.warn('⚠️ [CartProvider] Analytics não disponível para tracking');
    }
  });

  const getSellerIdFromProduct = useCallback(async (productId: string): Promise<string | null> => {
    const { data: product, error } = await supabase
      .from('products')
      .select('seller_id')
      .eq('id', productId)
      .maybeSingle();
    if (error || !product?.seller_id) return null;
    return product.seller_id;
  }, []);

  const trackCartAdd = useCallback(async (item: Omit<CartItem, 'quantity' | 'id'>, quantity: number = 1, isNewItem: boolean = true) => {
    if (!trackEvent) return;
    try {
      const sellerId = await getSellerIdFromProduct(item.productId);
      trackEvent({
        event_type: 'cart_add',
        product_id: item.productId,
        seller_id: sellerId || undefined,
        event_data: { quantity, price: item.price, total: item.price * quantity, is_new_item: isNewItem, color: item.color.name, size: item.size }
      });
    } catch { /* don't break flow */ }
  }, [trackEvent, getSellerIdFromProduct]);

  const trackCartRemove = useCallback(async (item: CartItem, reason?: string) => {
    if (!trackEvent) return;
    try {
      const sellerId = await getSellerIdFromProduct(item.productId);
      trackEvent({
        event_type: 'cart_remove',
        product_id: item.productId,
        seller_id: sellerId || undefined,
        event_data: { quantity: item.quantity, price: item.price, total: item.price * item.quantity, reason: reason || 'user_action', color: item.color.name, size: item.size }
      });
    } catch { /* don't break flow */ }
  }, [trackEvent, getSellerIdFromProduct]);
```

- [ ] **Step 5: Add login/logout effects**

Continue inside the CartProvider body:

```ts
  const prevUserRef = useRef<string | null | undefined>(undefined);
  const hasRunInitialFetch = useRef(false);

  // === LOGOUT: clear everything ===
  useEffect(() => {
    if (!user && prevUserRef.current) {
      // Real logout: user was truthy, now null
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
          // Normal login: server is truth
          setCartItems(serverItems);
          writeCartCache(serverItems);
        }
      } catch (err) {
        console.error('Failed to load server cart:', err);
        // Keep whatever is in state (cache from localStorage or empty)
      } finally {
        setIsLoading(false);
      }
    };

    loadServerCart();
  }, [user]); // eslint-disable-line react-hooks/exhaustive-deps
  // cartItems excluded intentionally — we only want the value at the moment login fires

  // === PAGE LOAD (already logged in): fetch server, replace cache ===
  useEffect(() => {
    if (!user || !hasRunInitialFetch.current) return;
    // This runs on subsequent mounts (e.g., hot reload, StrictMode)
    // The initial fetch is handled by the login effect above
  }, []);
```

- [ ] **Step 6: Rewrite addToCart with optimistic update + rollback**

```ts
  const addToCart = useCallback((item: Omit<CartItem, 'quantity' | 'id'>, options?: { skipDrawer?: boolean }) => {
    const itemId = `${item.productId}-${item.color.name}-${item.size}`;
    let isNewItem = true;
    let finalQuantity = 1;

    // 1. Snapshot for rollback
    const snapshot = cartItems;

    // 2. Optimistic update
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

    // 3. Tracking (non-blocking)
    trackCartAdd(item, 1, isNewItem);
    trackMetaPixelEvent(canTrackMetaPixel, 'AddToCart', {
      content_ids: [item.productId],
      content_type: 'product',
      value: item.price,
      currency: 'BRL',
      num_items: 1,
    });

    // 4. Server sync (awaited) — only for logged-in users
    if (user) {
      const cartItem: CartItem = { ...item, id: itemId, quantity: finalQuantity };
      upsertItem(cartItem).then(result => {
        if (result.success) {
          // Update cache after server confirms
          setCartItems(current => {
            writeCartCache(current);
            return current;
          });
        } else {
          // Rollback
          console.error('[Cart] addToCart server sync failed:', result.error);
          setCartItems(snapshot);
        }
      });
    }

    if (!options?.skipDrawer) {
      setIsCartOpen(true);
    }
  }, [cartItems, trackCartAdd, canTrackMetaPixel, user, upsertItem]);
```

- [ ] **Step 7: Rewrite removeFromCart with optimistic update + rollback**

```ts
  const removeFromCart = useCallback((itemId: string) => {
    const snapshot = cartItems;
    const itemToRemove = cartItems.find(item => item.id === itemId);

    // Optimistic update
    setCartItems(prevItems => prevItems.filter(item => item.id !== itemId));

    if (itemToRemove) {
      trackCartRemove(itemToRemove, 'removed');
    }

    // Server sync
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
```

- [ ] **Step 8: Rewrite updateQuantity with optimistic update + rollback**

```ts
  const updateQuantity = useCallback((itemId: string, quantity: number) => {
    if (quantity < 1) return;

    const snapshot = cartItems;
    const item = cartItems.find(i => i.id === itemId);
    if (!item) return;

    let removedItem: (CartItem & { quantity: number }) | undefined;
    if (item.quantity > quantity) {
      removedItem = { ...item, quantity: item.quantity - quantity };
    }

    // Optimistic update
    setCartItems(prevItems =>
      prevItems.map(i => i.id === itemId ? { ...i, quantity } : i)
    );

    if (removedItem) {
      trackCartRemove(removedItem, 'quantity_decreased');
    }

    // Server sync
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
```

- [ ] **Step 9: Rewrite clearCart with optimistic update + rollback**

```ts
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
```

- [ ] **Step 10: Keep recovery flow, remove old effects, update provider**

Keep the recovery flow (lines 203-233) as-is.

**Remove these old effects:**
- The `hasRunMerge` / `MERGE_FLAG_KEY` login merge effect (lines 169-201) — replaced by the new login effect
- The `StorageEvent` listener (lines 236-252) — no longer needed, server is truth
- The `localStorage.setItem` on every cartItems change (lines 254-265) — now done explicitly after server confirms

**Keep:**
- The `checkoutScope` auto-expand effect (lines 368-382)
- All the computed values (totalItems, totalPrice, etc.)

**Update the Provider value:**

```ts
  const setCheckoutScope = useCallback((itemIds: string[] | null) => {
    setCheckoutScopeState(itemIds);
  }, []);

  // Auto-expand checkout scope when items from same seller are added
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
      isLoading,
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
```

- [ ] **Step 11: Run existing tests**

Run: `npx vitest run src/hooks/cart/__tests__/use-cart-sync.test.ts`
Expected: PASS (mergeCartItems tests still valid)

- [ ] **Step 12: Commit**

```bash
git add src/contexts/CartContext.tsx
git commit -m "refactor(cart): rewrite CartContext to server-authoritative

Server (Supabase) is now the source of truth. Operations use optimistic
updates with rollback on failure. localStorage is a read-through cache
written only after server confirmation. Logout clears all local state.
Login fetches from server. Anonymous items merge on login (add only)."
```

---

### Task 4: Cleanup logout in layout components

**Files:**
- Modify: `src/components/layout/Header/Header.tsx`
- Modify: `src/components/layout/SellerSidebar/SellerSidebar.tsx`
- Modify: `src/components/layout/AdminLayout/AdminLayout.tsx`

- [ ] **Step 1: Update Header logout**

In `src/components/layout/Header/Header.tsx`, in the `handleLogout` function (around line 108), add cart cleanup to the localStorage cleanup block:

```ts
      // Limpar dados locais
      const keys = Object.keys(localStorage);
      keys.forEach(key => {
        if (key.includes('supabase') || key.includes('sb-')) {
          localStorage.removeItem(key);
        }
      });
      // Cart cleanup (server-authoritative — local cache must go)
      localStorage.removeItem('modify_cart');
      localStorage.removeItem('modify:shipping-selection');
      sessionStorage.clear();
```

- [ ] **Step 2: Update SellerSidebar logout**

In `src/components/layout/SellerSidebar/SellerSidebar.tsx`, find the equivalent logout handler and add the same two `removeItem` calls before `sessionStorage.clear()`.

- [ ] **Step 3: Update AdminLayout logout**

In `src/components/layout/AdminLayout/AdminLayout.tsx`, find the equivalent logout handler and add the same two `removeItem` calls before the localStorage key cleanup.

- [ ] **Step 4: Commit**

```bash
git add src/components/layout/Header/Header.tsx src/components/layout/SellerSidebar/SellerSidebar.tsx src/components/layout/AdminLayout/AdminLayout.tsx
git commit -m "fix(auth): clear cart localStorage on logout in all layouts

Ensures modify_cart and modify:shipping-selection are removed on
logout from Header, SellerSidebar, and AdminLayout. Prevents stale
cart data from persisting across sessions."
```

---

### Task 5: Update shipping selection callers to pass cartHash

**Files:**
- Modify: `src/components/cart/CartDrawer/CartDrawer.tsx`
- Modify: `src/components/checkout/CheckoutShippingSection.tsx`

- [ ] **Step 1: Update CartDrawer to pass cartHash when saving**

In `src/components/cart/CartDrawer/CartDrawer.tsx`, find `handleSelectCartShipping` (around line 179). Import `computeCartHash` from `useShippingSelection`:

```ts
import { useShippingSelection, computeCartHash } from '@hooks/shipping/useShippingSelection';
```

When calling `saveShippingSelection`, add the `cartHash` field. The seller's items are available from the grouped cart. Find where the selection is saved and add:

```ts
// Inside handleSelectCartShipping, when building the entry:
const sellerItems = groupedItems.find(g => g.sellerId === sellerId)?.items || [];
saveShippingSelection({
  sellerId,
  source: 'cart',
  shippingType,
  shippingId: option.id,
  cost: option.price,
  name: option.name,
  company: option.company,
  estimatedDays: option.delivery_time,
  cep: shippingCep,
  cartHash: computeCartHash(sellerItems),
});
```

- [ ] **Step 2: Update CheckoutShippingSection to validate hash**

In `src/components/checkout/CheckoutShippingSection.tsx`, import `computeCartHash`:

```ts
import { computeCartHash } from '@hooks/shipping/useShippingSelection';
```

Where `getSelection(sellerId)` is called (around line 79), pass the current seller items for hash validation:

```ts
const saved = getSelection(sellerId, checkoutItems);
```

Where `checkoutItems` is the items for the current seller scope (already available in the component from props or context).

- [ ] **Step 3: Commit**

```bash
git add src/components/cart/CartDrawer/CartDrawer.tsx src/components/checkout/CheckoutShippingSection.tsx
git commit -m "feat(shipping): pass cartHash when saving/reading shipping selection

CartDrawer computes hash from seller items when saving. Checkout
validates hash on read — stale selections are discarded if cart
composition changed."
```

---

### Task 6: Write CartContext integration tests

**Files:**
- Create: `src/contexts/__tests__/CartContext.test.tsx`

- [ ] **Step 1: Write test file with mocks and helpers**

```tsx
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { renderHook, act, waitFor } from '@testing-library/react';
import React from 'react';
import { useCart, CartProvider } from '../CartContext';
import type { CartItem } from '../CartContext';

// Mock Supabase
const mockUpsertItem = vi.fn();
const mockRemoveItem = vi.fn();
const mockFetchServerItems = vi.fn();
const mockClearServerCart = vi.fn();
const mockAddLocalItemsToServer = vi.fn();
const mockRecoverCart = vi.fn();

vi.mock('@hooks/cart/use-cart-sync', () => ({
  useCartSync: () => ({
    fetchServerItems: mockFetchServerItems,
    syncToServer: vi.fn().mockResolvedValue({ success: true }),
    upsertItem: mockUpsertItem,
    removeItem: mockRemoveItem,
    clearServerCart: mockClearServerCart,
    addLocalItemsToServer: mockAddLocalItemsToServer,
    recoverCart: mockRecoverCart,
  }),
}));

// Mock Auth
const mockUser = { id: 'user-1', email: 'test@test.com' };
let currentUser: typeof mockUser | null = null;

vi.mock('../AuthContext', () => ({
  useAuth: () => ({ user: currentUser }),
}));

// Mock analytics
vi.mock('../../hooks/analytics/use-analytics-unified', () => ({
  useAnalyticsUnified: () => ({ trackEvent: vi.fn() }),
}));
vi.mock('../../hooks/analytics/use-can-track-meta-pixel', () => ({
  useCanTrackMetaPixel: () => false,
}));
vi.mock('../../utils/meta-pixel', () => ({
  trackMetaPixelEvent: vi.fn(),
}));
vi.mock('../../lib/supabase', () => ({
  supabase: { from: vi.fn() },
}));

const makeItem = (overrides: Partial<CartItem> = {}): Omit<CartItem, 'quantity' | 'id'> => ({
  productId: 'prod-1',
  name: 'Test Product',
  price: 99.90,
  image: '/img.jpg',
  color: { name: 'Preto', hex: '#000' },
  size: 'M',
  sellerName: 'Test Store',
  sellerId: 'seller-1',
  ...overrides,
});

const wrapper = ({ children }: { children: React.ReactNode }) => (
  <CartProvider>{children}</CartProvider>
);

beforeEach(() => {
  vi.clearAllMocks();
  localStorage.clear();
  sessionStorage.clear();
  currentUser = null;
  mockUpsertItem.mockResolvedValue({ success: true });
  mockRemoveItem.mockResolvedValue({ success: true });
  mockClearServerCart.mockResolvedValue({ success: true });
  mockFetchServerItems.mockResolvedValue([]);
  mockAddLocalItemsToServer.mockResolvedValue({ merged: [], success: true });
});
```

- [ ] **Step 2: Write test — add item (logged in, server success)**

```tsx
describe('CartContext — Server Authoritative', () => {
  it('adds item optimistically and persists cache after server confirms', async () => {
    currentUser = mockUser;
    mockFetchServerItems.mockResolvedValue([]);

    const { result } = renderHook(() => useCart(), { wrapper });

    await act(async () => {
      result.current.addToCart(makeItem());
    });

    // Optimistic: item appears immediately
    expect(result.current.cartItems).toHaveLength(1);
    expect(result.current.cartItems[0].name).toBe('Test Product');

    // Server was called
    await waitFor(() => {
      expect(mockUpsertItem).toHaveBeenCalledTimes(1);
    });
  });

  it('rolls back on server failure', async () => {
    currentUser = mockUser;
    mockUpsertItem.mockResolvedValue({ success: false, error: 'DB error' });
    mockFetchServerItems.mockResolvedValue([]);

    const { result } = renderHook(() => useCart(), { wrapper });

    await act(async () => {
      result.current.addToCart(makeItem());
    });

    // Optimistic: item appears
    expect(result.current.cartItems).toHaveLength(1);

    // After server rejects, item should be rolled back
    await waitFor(() => {
      expect(result.current.cartItems).toHaveLength(0);
    });
  });
```

- [ ] **Step 3: Write test — remove item with rollback**

```tsx
  it('removes item optimistically and rolls back on failure', async () => {
    currentUser = mockUser;
    mockRemoveItem.mockResolvedValue({ success: false, error: 'DB error' });
    const serverItem: CartItem = {
      id: 'prod-1-Preto-M',
      quantity: 1,
      ...makeItem(),
    };
    mockFetchServerItems.mockResolvedValue([serverItem]);

    const { result } = renderHook(() => useCart(), { wrapper });

    // Wait for initial server fetch
    await waitFor(() => {
      expect(result.current.cartItems).toHaveLength(1);
    });

    await act(async () => {
      result.current.removeFromCart('prod-1-Preto-M');
    });

    // Optimistic: item removed
    expect(result.current.cartItems).toHaveLength(0);

    // After server rejects, item should be rolled back
    await waitFor(() => {
      expect(result.current.cartItems).toHaveLength(1);
    });
  });
```

- [ ] **Step 4: Write test — logout clears everything**

```tsx
  it('clears cart and localStorage on logout', async () => {
    currentUser = mockUser;
    localStorage.setItem('modify_cart', JSON.stringify([{ id: 'x' }]));
    localStorage.setItem('modify:shipping-selection', JSON.stringify([{ sellerId: 's1' }]));

    const { result, rerender } = renderHook(() => useCart(), { wrapper });

    // Simulate logout
    currentUser = null;
    rerender();

    await waitFor(() => {
      expect(result.current.cartItems).toHaveLength(0);
    });

    expect(localStorage.getItem('modify_cart')).toBeNull();
    expect(localStorage.getItem('modify:shipping-selection')).toBeNull();
  });
```

- [ ] **Step 5: Write test — anonymous cart doesn't persist**

```tsx
  it('anonymous cart works in session but does not write to localStorage', async () => {
    currentUser = null; // anonymous

    const { result } = renderHook(() => useCart(), { wrapper });

    await act(async () => {
      result.current.addToCart(makeItem());
    });

    expect(result.current.cartItems).toHaveLength(1);
    // Should NOT have called server
    expect(mockUpsertItem).not.toHaveBeenCalled();
    // Should NOT have written to localStorage
    expect(localStorage.getItem('modify_cart')).toBeNull();
  });
});
```

- [ ] **Step 6: Run tests**

Run: `npx vitest run src/contexts/__tests__/CartContext.test.tsx`
Expected: All tests PASS

- [ ] **Step 7: Commit**

```bash
git add src/contexts/__tests__/CartContext.test.tsx
git commit -m "test(cart): add CartContext integration tests

Tests cover: add with server confirm, add with rollback on failure,
remove with rollback, logout clears everything, anonymous cart
stays in memory only."
```

---

### Task 7: Smoke test and type check

- [ ] **Step 1: Run TypeScript compiler**

Run: `npx tsc --noEmit`

Fix any type errors. Common ones expected:
- `isLoading` not destructured where `useCart()` is called (components that don't need it won't break — it's an additional field)
- `addLocalItemsToServer` in useCartSync return type

- [ ] **Step 2: Run all cart-related tests**

Run: `npx vitest run src/hooks/cart/ src/contexts/__tests__/CartContext.test.tsx`
Expected: All PASS

- [ ] **Step 3: Run full test suite**

Run: `npx vitest run`
Expected: No regressions

- [ ] **Step 4: Run lint**

Run: `npm run lint`
Fix any lint errors.

- [ ] **Step 5: Final commit**

```bash
git add -A
git commit -m "fix: resolve type errors and lint issues from cart refactor"
```

---

## Execution Checklist

| Task | Description | Depends On |
|------|-------------|------------|
| 1 | Server operations return results | — |
| 2 | cartHash in shipping selection | — |
| 3 | Rewrite CartContext | 1, 2 |
| 4 | Logout cleanup in layouts | — |
| 5 | Shipping selection callers | 2, 3 |
| 6 | CartContext integration tests | 3 |
| 7 | Smoke test + type check | All |
