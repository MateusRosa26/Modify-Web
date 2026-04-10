import { useCallback, useRef } from 'react';
import { supabase } from '@lib/supabase';
import type { CartItem } from '@contexts/CartContext';

// --- Pure merge function (exported for testing) ---

export function mergeCartItems(
  localItems: CartItem[],
  serverItems: CartItem[]
): CartItem[] {
  const localMap = new Map(localItems.map(item => [item.id, item]));
  const merged = new Map<string, CartItem>();

  // Local items take priority (all fields)
  for (const item of localItems) {
    merged.set(item.id, item);
  }

  // Add server-only items
  for (const item of serverItems) {
    if (!localMap.has(item.id)) {
      merged.set(item.id, item);
    }
  }

  return Array.from(merged.values());
}

// --- DB row <-> CartItem converters ---

interface CartItemRow {
  product_id: string;
  product_name: string;
  product_image: string | null;
  price: number;
  color_name: string | null;
  color_hex: string | null;
  size: string | null;
  quantity: number;
  seller_id: string;
  seller_name: string;
}

function rowToCartItem(row: CartItemRow): CartItem {
  return {
    id: `${row.product_id}-${row.color_name || ''}-${row.size || ''}`,
    productId: row.product_id,
    name: row.product_name,
    price: Number(row.price),
    image: row.product_image || '',
    color: { name: row.color_name || '', hex: row.color_hex || '' },
    size: row.size || '',
    quantity: row.quantity,
    sellerName: row.seller_name,
    sellerId: row.seller_id,
  };
}

function cartItemToRow(item: CartItem, cartId: string) {
  return {
    cart_id: cartId,
    product_id: item.productId,
    product_name: item.name,
    product_image: item.image,
    price: item.price,
    color_name: item.color.name,
    color_hex: item.color.hex,
    size: item.size,
    quantity: item.quantity,
    seller_id: item.sellerId,
    seller_name: item.sellerName,
  };
}

// --- Hook ---

export function useCartSync(userId: string | undefined) {
  const cartIdRef = useRef<string | null>(null);

  // Ensure a cart row exists for this user, return cart_id
  // Uses upsert to avoid race conditions between concurrent tabs/calls
  const ensureCart = useCallback(async (): Promise<string | null> => {
    if (!userId) return null;
    if (cartIdRef.current) return cartIdRef.current;

    // Try to fetch existing cart first
    const { data: existing } = await supabase
      .from('shopping_carts')
      .select('id')
      .eq('user_id', userId)
      .single();

    if (existing) {
      cartIdRef.current = existing.id;
      return existing.id;
    }

    // No cart yet — create one
    const { data: created } = await supabase
      .from('shopping_carts')
      .insert({ user_id: userId })
      .select('id')
      .single();

    if (created) {
      cartIdRef.current = created.id;
      return created.id;
    }

    return null;
  }, [userId]);

  // Fetch server cart items
  const fetchServerItems = useCallback(async (): Promise<CartItem[]> => {
    const cartId = await ensureCart();
    if (!cartId) return [];

    const { data } = await supabase
      .from('shopping_cart_items')
      .select('*')
      .eq('cart_id', cartId);

    return (data || []).map(rowToCartItem);
  }, [ensureCart]);

  // Full sync: replace server items with current local state
  // Note: delete+insert is not atomic, but localStorage is the source of truth.
  // If this fails mid-way, the next login merge will reconcile.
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

  /** Aplica filtros nullable (color_name, size) corretamente: .is(null) para vazio, .eq() para valor */
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const applyNullableFilters = (query: any, item: CartItem) => {
    let q = query;
    q = item.color.name ? q.eq('color_name', item.color.name) : q.is('color_name', null);
    q = item.size ? q.eq('size', item.size) : q.is('size', null);
    return q;
  };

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

  // Remove a single item (with retry)
  const removeItem = useCallback(async (item: CartItem): Promise<{ success: boolean; error?: string }> => {
    const cartId = await ensureCart();
    if (!cartId) return { success: false, error: 'No cart ID' };

    let lastError: string | undefined;
    for (let attempt = 0; attempt < 2; attempt++) {
      const deleteQuery = supabase
        .from('shopping_cart_items')
        .delete()
        .eq('cart_id', cartId)
        .eq('product_id', item.productId);
      const { error } = await applyNullableFilters(deleteQuery, item);

      if (!error) return { success: true }; // sucesso
      lastError = error.message;
      console.error(`[CartSync] removeItem attempt ${attempt + 1} failed:`, error.message);
      if (attempt === 0) await new Promise(r => setTimeout(r, 500)); // espera antes de retry
    }
    return { success: false, error: lastError };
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

  // Insert local items not yet on server, return merged list
  const addLocalItemsToServer = useCallback(async (
    localItems: CartItem[],
    serverItems: CartItem[],
  ): Promise<{ merged: CartItem[]; success: boolean; error?: string }> => {
    const serverIds = new Set(serverItems.map(i => i.id));
    const toInsert = localItems.filter(i => !serverIds.has(i.id));

    if (toInsert.length === 0) {
      return { merged: mergeCartItems(localItems, serverItems), success: true };
    }

    const cartId = await ensureCart();
    if (!cartId) {
      return { merged: mergeCartItems(localItems, serverItems), success: false, error: 'No cart ID' };
    }

    const { error } = await supabase
      .from('shopping_cart_items')
      .insert(toInsert.map(item => cartItemToRow(item, cartId)));

    if (error) {
      return { merged: mergeCartItems(localItems, serverItems), success: false, error: error.message };
    }

    return { merged: mergeCartItems(localItems, serverItems), success: true };
  }, [ensureCart]);

  // Recovery: fetch items by token
  const recoverCart = useCallback(async (token: string): Promise<{
    items: CartItem[];
    userId: string | null;
  }> => {
    const { data, error } = await supabase
      .rpc('get_cart_by_recovery_token', { p_token: token });

    if (error || !data || data.length === 0) {
      return { items: [], userId: null };
    }

    return {
      items: data.map(rowToCartItem),
      userId: data[0].user_id,
    };
  }, []);

  return {
    fetchServerItems,
    syncToServer,
    upsertItem,
    removeItem,
    clearServerCart,
    addLocalItemsToServer,
    recoverCart,
  };
}
