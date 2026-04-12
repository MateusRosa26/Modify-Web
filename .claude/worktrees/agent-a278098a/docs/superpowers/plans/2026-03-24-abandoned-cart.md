# Abandoned Cart Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Persist shopping carts server-side, detect 24h abandoned carts, and send recovery emails with product details and optional seller-configured coupons.

**Architecture:** Write-through sync — localStorage remains the UI source of truth, with async upserts to Supabase when logged in. A daily cron edge function detects stale carts (>24h) and sends recovery emails. Sellers configure coupon auto-attach via their Coupons page.

**Tech Stack:** React 19, Supabase (PostgreSQL + Edge Functions + RLS), Resend email, Vitest + RTL

**Spec:** `docs/superpowers/specs/2026-03-24-abandoned-cart-design.md`

---

## File Map

| Action | File | Responsibility |
|--------|------|---------------|
| Create | `supabase/migrations/2026MMDD000000_shopping_carts.sql` | Tables, RLS, trigger, RPC, indexes |
| Create | `supabase/migrations/2026MMDD000001_seller_abandoned_cart_config.sql` | Columns on seller_profiles |
| Modify | `src/contexts/CartContext.tsx` | Add sellerId to CartItem, integrate sync hook |
| Create | `src/hooks/cart/use-cart-sync.ts` | Merge, upsert, delete, recovery logic |
| Create | `src/hooks/cart/__tests__/use-cart-sync.test.ts` | Unit tests for merge logic |
| Create | `supabase/functions/check-abandoned-carts/index.ts` | Cron edge function (builds email HTML inline, sends via send-email) |
| Modify | `src/hooks/seller/use-seller-profile.ts` | Add abandoned cart fields to SellerProfile interface |
| Modify | `src/pages/seller/coupons/CouponsManagement.tsx` | Add abandoned cart recovery card above filters |

---

## Task 1: Database Migration — Cart Tables

**Files:**
- Create: `supabase/migrations/20260324000000_shopping_carts.sql`

- [ ] **Step 1: Write the migration**

```sql
-- Shopping carts: 1 per user, server-side persistence
CREATE TABLE shopping_carts (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id         UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  recovery_token  UUID UNIQUE DEFAULT gen_random_uuid(),
  updated_at      TIMESTAMPTZ DEFAULT now(),
  created_at      TIMESTAMPTZ DEFAULT now(),
  UNIQUE(user_id)
);

CREATE INDEX idx_shopping_carts_updated_at ON shopping_carts(updated_at);

-- Cart items: denormalized product data for email snapshots
CREATE TABLE shopping_cart_items (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  cart_id         UUID NOT NULL REFERENCES shopping_carts(id) ON DELETE CASCADE,
  product_id      UUID NOT NULL,
  product_name    TEXT NOT NULL,
  product_image   TEXT,
  price           NUMERIC(10,2) NOT NULL,
  color_name      TEXT,
  color_hex       TEXT,
  size            TEXT,
  quantity        INTEGER NOT NULL DEFAULT 1,
  seller_id       UUID NOT NULL,
  seller_name     TEXT NOT NULL,
  created_at      TIMESTAMPTZ DEFAULT now()
);

CREATE INDEX idx_shopping_cart_items_cart_id ON shopping_cart_items(cart_id);

-- Abandoned cart email tracking: 1 email per abandonment cycle
CREATE TABLE abandoned_cart_emails (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  cart_id         UUID NOT NULL REFERENCES shopping_carts(id) ON DELETE CASCADE,
  user_id         UUID NOT NULL,
  sent_at         TIMESTAMPTZ DEFAULT now(),
  cart_updated_at TIMESTAMPTZ NOT NULL,
  coupon_code     TEXT
);

CREATE UNIQUE INDEX idx_abandoned_cart_email_cycle
  ON abandoned_cart_emails(cart_id, cart_updated_at);

-- Trigger: update shopping_carts.updated_at when items change
CREATE OR REPLACE FUNCTION update_shopping_cart_updated_at()
RETURNS TRIGGER AS $$
DECLARE
  target_cart_id UUID;
BEGIN
  IF TG_OP = 'DELETE' THEN
    target_cart_id := OLD.cart_id;
  ELSE
    target_cart_id := NEW.cart_id;
  END IF;

  UPDATE shopping_carts SET updated_at = now() WHERE id = target_cart_id;

  IF TG_OP = 'DELETE' THEN
    RETURN OLD;
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trg_cart_item_update_cart_ts
  AFTER INSERT OR UPDATE OR DELETE ON shopping_cart_items
  FOR EACH ROW EXECUTE FUNCTION update_shopping_cart_updated_at();

-- RLS: users can only access their own cart
ALTER TABLE shopping_carts ENABLE ROW LEVEL SECURITY;
ALTER TABLE shopping_cart_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE abandoned_cart_emails ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can manage own cart"
  ON shopping_carts FOR ALL
  USING (user_id = auth.uid())
  WITH CHECK (user_id = auth.uid());

CREATE POLICY "Users can manage own cart items"
  ON shopping_cart_items FOR ALL
  USING (cart_id IN (SELECT id FROM shopping_carts WHERE user_id = auth.uid()))
  WITH CHECK (cart_id IN (SELECT id FROM shopping_carts WHERE user_id = auth.uid()));

CREATE POLICY "Service role only for abandoned cart emails"
  ON abandoned_cart_emails FOR ALL
  USING (false);

-- RPC: recovery token lookup (SECURITY DEFINER for pre-auth access)
CREATE OR REPLACE FUNCTION get_cart_by_recovery_token(p_token UUID)
RETURNS TABLE (
  cart_id         UUID,
  user_id         UUID,
  product_id      UUID,
  product_name    TEXT,
  product_image   TEXT,
  price           NUMERIC(10,2),
  color_name      TEXT,
  color_hex       TEXT,
  size            TEXT,
  quantity        INTEGER,
  seller_id       UUID,
  seller_name     TEXT
) AS $$
BEGIN
  RETURN QUERY
  SELECT
    sc.id AS cart_id,
    sc.user_id,
    sci.product_id,
    sci.product_name,
    sci.product_image,
    sci.price,
    sci.color_name,
    sci.color_hex,
    sci.size,
    sci.quantity,
    sci.seller_id,
    sci.seller_name
  FROM shopping_carts sc
  JOIN shopping_cart_items sci ON sci.cart_id = sc.id
  WHERE sc.recovery_token = p_token;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- RPC: find abandoned carts (>24h, has items, no email this cycle, no recent order, marketing opt-in)
CREATE OR REPLACE FUNCTION find_abandoned_carts()
RETURNS TABLE (
  id              UUID,
  user_id         UUID,
  recovery_token  UUID,
  updated_at      TIMESTAMPTZ,
  email           TEXT,
  user_name       TEXT
) AS $$
BEGIN
  RETURN QUERY
  SELECT
    sc.id,
    sc.user_id,
    sc.recovery_token,
    sc.updated_at,
    u.email::TEXT,
    (u.raw_user_meta_data->>'full_name')::TEXT AS user_name
  FROM shopping_carts sc
  JOIN users u ON u.id = sc.user_id
  WHERE sc.updated_at < now() - interval '24 hours'
    AND EXISTS (SELECT 1 FROM shopping_cart_items WHERE cart_id = sc.id)
    AND NOT EXISTS (
      SELECT 1 FROM abandoned_cart_emails
      WHERE cart_id = sc.id AND cart_updated_at = sc.updated_at
    )
    AND NOT EXISTS (
      SELECT 1 FROM orders
      WHERE user_id = sc.user_id AND created_at > sc.updated_at
    )
    AND COALESCE((u.raw_user_meta_data->>'marketing_emails')::boolean, true) = true;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- RPC: cleanup old empty carts (>30 days, no items)
CREATE OR REPLACE FUNCTION cleanup_old_carts()
RETURNS void AS $$
BEGIN
  DELETE FROM shopping_carts
  WHERE updated_at < now() - interval '30 days'
    AND NOT EXISTS (SELECT 1 FROM shopping_cart_items WHERE cart_id = shopping_carts.id);
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;
```

- [ ] **Step 2: Apply migration**

Run: `npx supabase migration up` or apply via Supabase MCP tool.

- [ ] **Step 3: Verify tables exist**

Run SQL: `SELECT table_name FROM information_schema.tables WHERE table_schema = 'public' AND table_name LIKE 'shopping_cart%';`
Expected: `shopping_carts`, `shopping_cart_items`

- [ ] **Step 4: Commit**

```bash
git add supabase/migrations/20260324000000_shopping_carts.sql
git commit -m "feat(db): add shopping_carts, cart_items, abandoned_cart_emails tables"
```

---

## Task 2: Database Migration — Seller Config Columns

**Files:**
- Create: `supabase/migrations/20260324000001_seller_abandoned_cart_config.sql`

- [ ] **Step 1: Write the migration**

```sql
ALTER TABLE seller_profiles
  ADD COLUMN abandoned_cart_coupon_enabled BOOLEAN DEFAULT false,
  ADD COLUMN abandoned_cart_coupon_id UUID REFERENCES coupons(id) ON DELETE SET NULL;
```

`ON DELETE SET NULL` ensures that if the coupon is deleted, the field resets (equivalent to disabled).

- [ ] **Step 2: Apply migration**

- [ ] **Step 3: Commit**

```bash
git add supabase/migrations/20260324000001_seller_abandoned_cart_config.sql
git commit -m "feat(db): add abandoned cart coupon config to seller_profiles"
```

---

## Task 3: Add `sellerId` to CartItem Interface

**Files:**
- Modify: `src/contexts/CartContext.tsx:7-20` (CartItem interface)
- Modify: `src/contexts/CartContext.tsx:204-230` (addToCart)

This is a prerequisite — the current CartItem has `sellerName` but not `sellerId`. The seller_id is already available on the product page and in analytics tracking (lines 112-142 fetch it async), but it's not stored on the CartItem.

- [ ] **Step 1: Update CartItem interface**

In `src/contexts/CartContext.tsx`, add `sellerId` to the CartItem interface (around line 7-20):

```typescript
export interface CartItem {
  id: string;
  productId: string;
  name: string;
  price: number;
  image: string;
  color: { name: string; hex: string };
  size: string;
  quantity: number;
  sellerName: string;
  sellerId: string;  // NEW
}
```

- [ ] **Step 2: Update addToCart to require sellerId**

The `addToCart` function (line ~204) creates new CartItem objects. Update the function signature and the item construction to include `sellerId`. The `id` field is built as `${productId}-${color}-${size}` — this doesn't change.

Find every call site of `addToCart()` and add `sellerId` parameter. Known call sites:
- `src/pages/product/ProductDetailsPage.tsx` — main add-to-cart (seller data is available from product query)
- `src/contexts/CartContext.tsx` — internal item construction

Verify no other call sites exist:
Run: `grep -rn "addToCart(" src/ --include="*.tsx" --include="*.ts"`

- [ ] **Step 3: Verify build passes**

Run: `npm run build`
Expected: No TypeScript errors related to CartItem.

- [ ] **Step 4: Commit**

```bash
git add src/contexts/CartContext.tsx
git add <all modified call sites>
git commit -m "feat(cart): add sellerId to CartItem interface"
```

---

## Task 4: Cart Sync Hook — `use-cart-sync.ts`

**Files:**
- Create: `src/hooks/cart/use-cart-sync.ts`
- Create: `src/hooks/cart/__tests__/use-cart-sync.test.ts`

### Step Group A: Merge Logic (Pure Function, Testable)

- [ ] **Step 1: Write failing tests for merge logic**

Create `src/hooks/cart/__tests__/use-cart-sync.test.ts`:

```typescript
import { describe, it, expect } from 'vitest';
import { mergeCartItems } from '../use-cart-sync';
import type { CartItem } from '@contexts/CartContext';

const makeItem = (overrides: Partial<CartItem> = {}): CartItem => ({
  id: 'prod1-Preto-M',
  productId: 'prod1',
  name: 'Camiseta Básica',
  price: 79.90,
  image: '/img.jpg',
  color: { name: 'Preto', hex: '#000000' },
  size: 'M',
  quantity: 1,
  sellerName: 'Loja X',
  sellerId: 'seller1',
  ...overrides,
});

describe('mergeCartItems', () => {
  it('returns localStorage items when server is empty', () => {
    const local = [makeItem()];
    const server: CartItem[] = [];
    const result = mergeCartItems(local, server);
    expect(result).toEqual(local);
  });

  it('returns server items when localStorage is empty', () => {
    const local: CartItem[] = [];
    const server = [makeItem()];
    const result = mergeCartItems(local, server);
    expect(result).toEqual(server);
  });

  it('localStorage prevails for duplicate items (all fields)', () => {
    const local = [makeItem({ price: 89.90, quantity: 3 })];
    const server = [makeItem({ price: 79.90, quantity: 1 })];
    const result = mergeCartItems(local, server);
    expect(result).toHaveLength(1);
    expect(result[0].price).toBe(89.90);
    expect(result[0].quantity).toBe(3);
  });

  it('merges unique items from both sources', () => {
    const local = [makeItem({ id: 'prod1-Preto-M', productId: 'prod1' })];
    const server = [makeItem({ id: 'prod2-Azul-G', productId: 'prod2', name: 'Calça' })];
    const result = mergeCartItems(local, server);
    expect(result).toHaveLength(2);
  });

  it('returns empty array when both are empty', () => {
    const result = mergeCartItems([], []);
    expect(result).toEqual([]);
  });
});
```

- [ ] **Step 2: Run tests to verify they fail**

Run: `npx vitest run src/hooks/cart/__tests__/use-cart-sync.test.ts`
Expected: FAIL — `mergeCartItems` not found

- [ ] **Step 3: Implement merge logic + sync hook**

Create `src/hooks/cart/use-cart-sync.ts`:

```typescript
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

// --- DB row ↔ CartItem converters ---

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

    const { data } = await supabase
      .from('shopping_carts')
      .upsert({ user_id: userId }, { onConflict: 'user_id', ignoreDuplicates: true })
      .select('id')
      .single();

    if (data) {
      cartIdRef.current = data.id;
      return data.id;
    }

    // Fallback: if upsert returned nothing (ignoreDuplicates), fetch existing
    const { data: existing } = await supabase
      .from('shopping_carts')
      .select('id')
      .eq('user_id', userId)
      .single();

    if (existing) {
      cartIdRef.current = existing.id;
      return existing.id;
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
  const syncToServer = useCallback(async (items: CartItem[]) => {
    const cartId = await ensureCart();
    if (!cartId) return;

    await supabase
      .from('shopping_cart_items')
      .delete()
      .eq('cart_id', cartId);

    if (items.length > 0) {
      await supabase
        .from('shopping_cart_items')
        .insert(items.map(item => cartItemToRow(item, cartId)));
    }
  }, [ensureCart]);

  // Upsert a single item
  const upsertItem = useCallback(async (item: CartItem) => {
    const cartId = await ensureCart();
    if (!cartId) return;

    // Delete existing with same product+color+size, then insert
    await supabase
      .from('shopping_cart_items')
      .delete()
      .eq('cart_id', cartId)
      .eq('product_id', item.productId)
      .eq('color_name', item.color.name)
      .eq('size', item.size);

    await supabase
      .from('shopping_cart_items')
      .insert(cartItemToRow(item, cartId));
  }, [ensureCart]);

  // Remove a single item
  const removeItem = useCallback(async (item: CartItem) => {
    const cartId = await ensureCart();
    if (!cartId) return;

    await supabase
      .from('shopping_cart_items')
      .delete()
      .eq('cart_id', cartId)
      .eq('product_id', item.productId)
      .eq('color_name', item.color.name)
      .eq('size', item.size);
  }, [ensureCart]);

  // Clear all items
  const clearServerCart = useCallback(async () => {
    const cartId = await ensureCart();
    if (!cartId) return;

    await supabase
      .from('shopping_cart_items')
      .delete()
      .eq('cart_id', cartId);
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
    recoverCart,
  };
}
```

- [ ] **Step 4: Run tests to verify they pass**

Run: `npx vitest run src/hooks/cart/__tests__/use-cart-sync.test.ts`
Expected: All 5 tests PASS

- [ ] **Step 5: Commit**

```bash
git add src/hooks/cart/use-cart-sync.ts src/hooks/cart/__tests__/use-cart-sync.test.ts
git commit -m "feat(cart): add cart sync hook with merge logic and tests"
```

---

## Task 5: Integrate Sync into CartContext

**Files:**
- Modify: `src/contexts/CartContext.tsx`

This is the core integration: CartContext calls useCartSync when user is logged in.

- [ ] **Step 1: Import and initialize sync hook**

In `CartContext.tsx`, import the hook and the auth context:

```typescript
import { useCartSync, mergeCartItems } from '@hooks/cart/use-cart-sync';
import { useAuth } from '@contexts/AuthContext'; // exported at AuthContext.tsx:18
```

Initialize inside the provider:

```typescript
const { user } = useAuth();
const {
  fetchServerItems,
  syncToServer,
  upsertItem,
  removeItem,
  clearServerCart,
  recoverCart,
} = useCartSync(user?.id);
```

- [ ] **Step 2: Add merge-on-login effect**

Add a `useEffect` that triggers when `user` changes from null to a value:

```typescript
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
      const merged = mergeCartItems(items, serverItems);
      setItems(merged);
      localStorage.setItem('modify_cart', JSON.stringify(merged));
      await syncToServer(merged);
    } catch (err) {
      console.error('Cart merge failed:', err);
      // localStorage already has correct data, no action needed
    }
  };

  runMerge();
}, [user]);
```

- [ ] **Step 3: Add write-through to cart operations**

Modify `addToCart` (line ~204): After updating localStorage, if user is logged in, call `upsertItem(newItem)` — fire-and-forget (no await blocking UI):

```typescript
// Inside addToCart, after setItems and localStorage update:
if (user) {
  upsertItem(updatedItem).catch(console.error);
}
```

Same pattern for `removeFromCart` → `removeItem()`, `updateQuantity` → `upsertItem()`, `clearCart` → `clearServerCart()`.

- [ ] **Step 4: Add cross-tab guard**

In the storage event listener (line ~173-189), add a flag to skip server sync:

```typescript
const handleStorageChange = (e: StorageEvent) => {
  if (e.key !== 'modify_cart') return;
  const newItems = e.newValue ? JSON.parse(e.newValue) : [];
  setItems(newItems); // Update state only, do NOT call upsertItem/syncToServer
};
```

The current code already only calls `setItems`, so verify it does NOT trigger write-through. If write-through is inside a `useEffect` watching `items`, guard it with a `isStorageEvent` ref.

- [ ] **Step 5: Add recovery flow**

Add recovery detection at the top of the provider, reading from URL:

```typescript
useEffect(() => {
  const params = new URLSearchParams(window.location.search);
  const recoveryToken = params.get('recover');
  if (!recoveryToken) return;

  const recover = async () => {
    const { items: recoveredItems, userId: cartOwnerId } = await recoverCart(recoveryToken);

    if (recoveredItems.length === 0) {
      // Invalid token — optionally show toast
      window.history.replaceState({}, '', '/cart');
      return;
    }

    if (!user) {
      // Redirect to login, preserve recovery URL
      window.location.href = `/login?redirect=${encodeURIComponent(window.location.pathname + window.location.search)}`;
      return;
    }

    if (user.id !== cartOwnerId) {
      // Wrong user — show error toast
      window.history.replaceState({}, '', '/cart');
      return;
    }

    // Load recovered items
    setItems(recoveredItems);
    localStorage.setItem('modify_cart', JSON.stringify(recoveredItems));
    window.history.replaceState({}, '', '/cart');
  };

  recover();
}, [user, recoverCart]);
```

- [ ] **Step 6: Verify build passes**

Run: `npm run build`
Expected: No errors.

- [ ] **Step 7: Commit**

```bash
git add src/contexts/CartContext.tsx
git commit -m "feat(cart): integrate server sync, merge-on-login, and recovery flow"
```

---

## Task 6: Edge Function — `check-abandoned-carts`

**Files:**
- Create: `supabase/functions/check-abandoned-carts/index.ts`

**IMPORTANT:** The `send-email` edge function expects pre-rendered `{ to, subject, html, text }` — it does NOT resolve templates. All existing `check-*` functions build HTML inline. This edge function must do the same.

Follow the exact pattern from `check-buyer-reengagement/index.ts` (uses `serve` from deno std).

- [ ] **Step 1: Create the edge function**

Create `supabase/functions/check-abandoned-carts/index.ts`:

```typescript
import { serve } from 'https://deno.land/std@0.168.0/http/server.ts';
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

const SUPABASE_URL = Deno.env.get('SUPABASE_URL')!;
const SERVICE_ROLE_KEY = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
const APP_URL = Deno.env.get('APP_URL') || 'https://www.modifybr.com.br';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

// --- Inline email HTML builders ---

function esc(s: string): string {
  return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

function formatPrice(value: number): string {
  return `R$ ${value.toFixed(2).replace('.', ',')}`;
}

function buildItemsHtml(items: any[]): string {
  return items.map((item: any) => `
    <tr>
      <td style="padding:12px;border-bottom:1px solid #eee;">
        <img src="${esc(item.product_image || '')}" alt="${esc(item.product_name)}" width="120" height="120" style="border-radius:8px;object-fit:cover;" />
      </td>
      <td style="padding:12px;border-bottom:1px solid #eee;vertical-align:top;">
        <strong style="color:#333;">${esc(item.product_name)}</strong><br/>
        <span style="color:#666;font-size:13px;">
          ${item.color_name ? `Cor: ${esc(item.color_name)}` : ''}
          ${item.color_name && item.size ? ' &middot; ' : ''}
          ${item.size ? `Tam: ${esc(item.size)}` : ''}
        </span><br/>
        <span style="color:#666;font-size:13px;">Qtd: ${item.quantity}</span>
      </td>
      <td style="padding:12px;border-bottom:1px solid #eee;vertical-align:top;text-align:right;">
        <strong style="color:#333;">${formatPrice(Number(item.price))}</strong>
      </td>
    </tr>
  `).join('');
}

function buildCouponsHtml(coupons: any[]): string {
  if (coupons.length === 0) return '';
  return coupons.map((c: any) => {
    const discount = c.discount_type === 'percentage'
      ? `${c.discount_value}% de desconto`
      : `${formatPrice(c.discount_value)} de desconto`;
    const rules: string[] = [];
    if (c.valid_until) rules.push(`Válido até ${new Date(c.valid_until).toLocaleDateString('pt-BR')}`);
    if (c.min_purchase_amount) rules.push(`Compra mínima: ${formatPrice(c.min_purchase_amount)}`);
    return `
      <div style="background:#fdf4ee;border:1px solid #e6a57e;border-radius:8px;padding:16px;margin:16px 0;">
        <p style="margin:0 0 8px;color:#333;">
          A loja <strong>${esc(c.seller_name)}</strong> tem um presente pra você!
        </p>
        <p style="margin:0 0 8px;font-size:18px;font-weight:bold;color:#e6a57e;">
          Use o cupom ${esc(c.code)} e ganhe ${discount}!
        </p>
        ${rules.length > 0 ? `<p style="margin:0;color:#888;font-size:12px;">${rules.join(' &middot; ')}</p>` : ''}
      </div>
    `;
  }).join('');
}

function buildEmailHtml(userName: string, items: any[], coupons: any[], recoveryUrl: string): string {
  return `<!DOCTYPE html><html><head><meta charset="utf-8"/></head>
<body style="margin:0;padding:0;background:#f5f5f5;font-family:Arial,sans-serif;">
  <div style="max-width:600px;margin:0 auto;background:#fff;">
    <div style="background:#FAFAFA;padding:24px;text-align:center;">
      <h1 style="margin:0;color:#333;font-size:20px;">Modify</h1>
      <p style="margin:4px 0 0;color:#888;font-size:14px;">Seu carrinho está esperando</p>
    </div>
    <div style="border-top:4px solid #e6a57e;padding:24px;">
      <p style="color:#333;font-size:16px;">Oi ${esc(userName)},</p>
      <p style="color:#555;">Notamos que você deixou alguns itens no seu carrinho. Eles ainda estão esperando por você!</p>
      <table width="100%" cellpadding="0" cellspacing="0" style="margin:20px 0;">
        ${buildItemsHtml(items)}
      </table>
      ${buildCouponsHtml(coupons)}
      <div style="text-align:center;margin:24px 0;">
        <a href="${esc(recoveryUrl)}"
           style="display:inline-block;background:#e6a57e;color:#fff;padding:14px 32px;border-radius:8px;text-decoration:none;font-weight:bold;font-size:16px;">
          Voltar ao meu carrinho
        </a>
      </div>
    </div>
    <div style="padding:16px;text-align:center;color:#999;font-size:12px;">
      <p>&copy; ${new Date().getFullYear()} Modify. Todos os direitos reservados.</p>
      <p>Este é um email automático, não responda.</p>
    </div>
  </div>
</body></html>`;
}

function buildEmailText(userName: string, items: any[], coupons: any[], recoveryUrl: string): string {
  let text = `Oi ${userName},\n\nVocê deixou itens no seu carrinho!\n\n`;
  text += items.map((i: any) => `- ${i.product_name} (${i.quantity}x) - ${formatPrice(Number(i.price))}`).join('\n');
  if (coupons.length > 0) {
    text += '\n\n';
    text += coupons.map((c: any) => `Cupom da loja ${c.seller_name}: ${c.code} (${c.discount_type === 'percentage' ? `${c.discount_value}%` : formatPrice(c.discount_value)})`).join('\n');
  }
  text += '\n\nVolte ao seu carrinho: ' + recoveryUrl;
  return text;
}

// --- Main handler ---

serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  try {
    const supabase = createClient(SUPABASE_URL, SERVICE_ROLE_KEY);

    // 1. Find abandoned carts via RPC (>24h, has items, no email this cycle, no recent order, LGPD ok)
    const { data: abandonedCarts, error: cartError } = await supabase
      .rpc('find_abandoned_carts');

    if (cartError) throw cartError;
    if (!abandonedCarts || abandonedCarts.length === 0) {
      return new Response(
        JSON.stringify({ success: true, sent: 0, message: 'No abandoned carts found' }),
        { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    let sent = 0;

    for (const cart of abandonedCarts) {
      try {
        // 2. Get cart items
        const { data: items } = await supabase
          .from('shopping_cart_items')
          .select('*')
          .eq('cart_id', cart.id);

        if (!items || items.length === 0) continue;

        // 3. Get unique seller IDs and their coupon configs
        const sellerIds = [...new Set(items.map((i: any) => i.seller_id))];
        const { data: sellers } = await supabase
          .from('seller_profiles')
          .select('id, brand_name, abandoned_cart_coupon_enabled, abandoned_cart_coupon_id, is_active, is_accepting_orders')
          .in('id', sellerIds);

        // 4. For enabled + active sellers, fetch their coupons
        const coupons: any[] = [];
        if (sellers) {
          for (const seller of sellers) {
            if (!seller.abandoned_cart_coupon_enabled || !seller.abandoned_cart_coupon_id) continue;
            if (!seller.is_active || !seller.is_accepting_orders) continue;

            const { data: coupon } = await supabase
              .from('coupons')
              .select('code, discount_type, discount_value, valid_until, min_purchase_amount, is_active')
              .eq('id', seller.abandoned_cart_coupon_id)
              .single();

            if (!coupon || !coupon.is_active) continue;
            if (coupon.valid_until && new Date(coupon.valid_until) < new Date()) continue;

            coupons.push({
              seller_name: seller.brand_name,
              code: coupon.code,
              discount_type: coupon.discount_type,
              discount_value: coupon.discount_value,
              valid_until: coupon.valid_until,
              min_purchase_amount: coupon.min_purchase_amount,
            });
          }
        }

        // 5. Build email HTML inline (send-email expects pre-rendered html/text)
        const recoveryUrl = `${APP_URL}/cart?recover=${cart.recovery_token}`;
        const userName = cart.user_name || 'Cliente';
        const subject = 'Você esqueceu algo no carrinho 👀';
        const html = buildEmailHtml(userName, items, coupons, recoveryUrl);
        const text = buildEmailText(userName, items, coupons, recoveryUrl);

        // 6. Send via send-email edge function
        const { error: emailError } = await supabase.functions.invoke('send-email', {
          body: { to: cart.email, subject, html, text },
        });

        if (emailError) {
          console.error(`Failed to send email for cart ${cart.id}:`, emailError);
          continue;
        }

        // 7. Record sent email
        await supabase.from('abandoned_cart_emails').insert({
          cart_id: cart.id,
          user_id: cart.user_id,
          cart_updated_at: cart.updated_at,
          coupon_code: coupons.length > 0 ? coupons.map((c: any) => c.code).join(',') : null,
        });

        sent++;
      } catch (innerErr) {
        console.error(`Error processing cart ${cart.id}:`, innerErr);
      }
    }

    // 8. Cleanup old empty carts (>30 days)
    await supabase.rpc('cleanup_old_carts');

    return new Response(
      JSON.stringify({ success: true, sent }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  } catch (err) {
    console.error('check-abandoned-carts error:', err);
    return new Response(
      JSON.stringify({ success: false, error: (err as Error).message }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  }
});
```

- [ ] **Step 2: Commit**

```bash
git add supabase/functions/check-abandoned-carts/index.ts
git commit -m "feat(cron): add check-abandoned-carts edge function with inline email rendering"
```

---

## Task 7: Update Seller Profile Interface

**Files:**
- Modify: `src/hooks/seller/use-seller-profile.ts:5-27` (SellerProfile interface)

- [ ] **Step 1: Add new fields to interface**

In `src/hooks/seller/use-seller-profile.ts`, add to the `SellerProfile` interface:

```typescript
abandoned_cart_coupon_enabled: boolean;
abandoned_cart_coupon_id: string | null;
```

- [ ] **Step 2: Add to UpdateSellerProfileData type**

Ensure the update type (around line 29-40) also includes these fields as optional:

```typescript
abandoned_cart_coupon_enabled?: boolean;
abandoned_cart_coupon_id?: string | null;
```

- [ ] **Step 3: Verify build**

Run: `npm run build`

- [ ] **Step 4: Commit**

```bash
git add src/hooks/seller/use-seller-profile.ts
git commit -m "feat(seller): add abandoned cart coupon fields to SellerProfile"
```

---

## Task 8: Seller UI — Abandoned Cart Card on Coupons Page

**Files:**
- Modify: `src/pages/seller/coupons/CouponsManagement.tsx`

- [ ] **Step 1: Add state and data fetching**

Add imports at the top of the file:

```typescript
import { FiShoppingCart } from 'react-icons/fi'; // add to existing react-icons import
import { useSellerProfile } from '@hooks/seller/use-seller-profile';
```

At the top of `CouponsManagement` component, add state for the abandoned cart config:

```typescript
const { sellerProfile, updateSellerProfile } = useSellerProfile();
const [abandonedCartEnabled, setAbandonedCartEnabled] = useState(false);
const [selectedCouponId, setSelectedCouponId] = useState<string | null>(null);

// Sync from profile on load
useEffect(() => {
  if (sellerProfile) {
    setAbandonedCartEnabled(sellerProfile.abandoned_cart_coupon_enabled);
    setSelectedCouponId(sellerProfile.abandoned_cart_coupon_id);
  }
}, [sellerProfile]);
```

- [ ] **Step 2: Add the highlighted card JSX**

Insert **above** the existing filter buttons (line ~174). The card should be a visually distinct section:

```tsx
{/* Abandoned Cart Recovery Card */}
<div className="bg-[#fdf4ee] border border-[#e6a57e]/30 rounded-xl p-6 mb-6">
  <div className="flex items-start justify-between">
    <div className="flex items-center gap-3">
      <div className="w-10 h-10 bg-[#e6a57e]/20 rounded-lg flex items-center justify-center">
        <FiShoppingCart className="w-5 h-5 text-[#e6a57e]" />
      </div>
      <div>
        <div className="flex items-center gap-2">
          <h3 className="font-semibold text-gray-800">Recuperação de Carrinho Abandonado</h3>
          {!sellerProfile?.abandoned_cart_coupon_enabled && (
            <span className="text-xs bg-[#e6a57e] text-white px-2 py-0.5 rounded-full">Novo</span>
          )}
        </div>
        <p className="text-sm text-gray-500 mt-1">
          Recupere vendas enviando cupons automáticos para clientes que deixaram produtos no carrinho
        </p>
      </div>
    </div>
    <label className="relative inline-flex items-center cursor-pointer">
      <input
        type="checkbox"
        checked={abandonedCartEnabled}
        onChange={async (e) => {
          const enabled = e.target.checked;
          if (enabled && !selectedCouponId) {
            setAbandonedCartEnabled(true);
            return; // Show coupon selector, don't save yet
          }
          setAbandonedCartEnabled(enabled);
          await updateSellerProfile.mutateAsync({
            abandoned_cart_coupon_enabled: enabled,
            abandoned_cart_coupon_id: enabled ? selectedCouponId : null,
          });
        }}
        className="sr-only peer"
      />
      <div className="w-11 h-6 bg-gray-200 peer-focus:outline-none rounded-full peer peer-checked:bg-[#e6a57e] after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:after:translate-x-full" />
    </label>
  </div>

  {/* Coupon selector — shown when toggle is ON */}
  {abandonedCartEnabled && (
    <div className="mt-4 pl-13">
      <label className="block text-sm font-medium text-gray-700 mb-2">
        Cupom para enviar automaticamente:
      </label>
      <div className="flex gap-3">
        <select
          value={selectedCouponId || ''}
          onChange={async (e) => {
            const couponId = e.target.value || null;
            setSelectedCouponId(couponId);
            if (couponId) {
              await updateSellerProfile.mutateAsync({
                abandoned_cart_coupon_enabled: true,
                abandoned_cart_coupon_id: couponId,
              });
            }
          }}
          className="flex-1 border border-gray-300 rounded-lg px-3 py-2 text-sm focus:ring-[#e6a57e] focus:border-[#e6a57e]"
        >
          <option value="">Selecione um cupom...</option>
          {coupons?.filter(c => c.is_active).map(c => (
            <option key={c.id} value={c.id}>
              {c.code} — {c.discount_type === 'percentage' ? `${c.discount_value}%` : `R$ ${c.discount_value}`}
              {c.valid_until ? ` (até ${new Date(c.valid_until).toLocaleDateString('pt-BR')})` : ''}
            </option>
          ))}
        </select>
        <button
          onClick={() => { setModalOpen(true); setModalMode('create'); }}
          className="text-sm text-[#e6a57e] hover:text-[#d4945e] font-medium whitespace-nowrap"
        >
          + Criar novo cupom
        </button>
      </div>
      {abandonedCartEnabled && !selectedCouponId && (
        <p className="text-sm text-amber-600 mt-2">Selecione um cupom para ativar a recuperação de carrinho</p>
      )}
      {/* Preview selected coupon */}
      {selectedCouponId && (() => {
        const selected = coupons?.find(c => c.id === selectedCouponId);
        if (!selected) return null;
        const isExpired = selected.valid_until && new Date(selected.valid_until) < new Date();
        return (
          <div className={`mt-3 p-3 rounded-lg border ${isExpired ? 'bg-red-50 border-red-200' : 'bg-white border-gray-200'}`}>
            <div className="flex items-center justify-between">
              <span className="text-sm font-medium">{selected.code}</span>
              <span className="text-sm text-gray-500">
                {selected.discount_type === 'percentage' ? `${selected.discount_value}% de desconto` : `R$ ${selected.discount_value} de desconto`}
              </span>
            </div>
            {isExpired && (
              <p className="text-xs text-red-600 mt-1">Este cupom está expirado. O email será enviado sem cupom.</p>
            )}
          </div>
        );
      })()}
    </div>
  )}
</div>
```

Note: Import `ShoppingCart` from lucide-react (or the icon library used in the project — check existing imports in the file).

- [ ] **Step 3: Verify build and visual test**

Run: `npm run build`
Then: `npm run dev` → navigate to seller coupons page and verify the card appears above the filters.

- [ ] **Step 4: Commit**

```bash
git add src/pages/seller/coupons/CouponsManagement.tsx
git commit -m "feat(seller): add abandoned cart recovery card to coupons page"
```

---

## Task 9: Integration Test — Full Flow Verification

**Files:**
- Manual testing steps

- [ ] **Step 1: Verify cart sync**

1. Open dev server (`npm run dev`)
2. Log in as a test user
3. Add items to cart → verify rows appear in `shopping_cart_items` via Supabase dashboard
4. Remove an item → verify it's deleted from DB
5. Log out → log back in → verify cart is preserved

- [ ] **Step 2: Verify recovery link**

1. Get recovery_token from `shopping_carts` table for the test user
2. Open `localhost:8080/cart?recover={token}` in an incognito window
3. Verify redirect to login
4. Log in → verify cart is restored

- [ ] **Step 3: Verify seller config**

1. Log in as a seller
2. Navigate to Coupons page
3. Verify the abandoned cart card appears
4. Toggle on, select a coupon, verify it saves to `seller_profiles`

- [ ] **Step 4: Run all tests**

Run: `npm run test`
Expected: All existing tests pass + new merge logic tests pass.

- [ ] **Step 5: Final commit**

```bash
git commit -m "test: verify abandoned cart full flow"
```

---

## Execution Order & Dependencies

```
Task 1 (DB tables + RPCs) ──┐
Task 2 (Seller cols) ───────┤
                             ├── Task 3 (sellerId in CartItem)
                             │         │
                             │         ├── Task 4 (Sync hook + tests)
                             │         │         │
                             │         │         ├── Task 5 (CartContext integration)
                             │         │
                             ├── Task 6 (Edge function) ── requires Task 1
                             │
                             ├── Task 7 (Seller profile interface)
                             │         │
                             │         ├── Task 8 (Seller UI) ── requires Task 2, 7
                             │
                             └── Task 9 (Integration test) ── requires all above
```

**Parallelizable groups:**
- Tasks 1 + 2 (independent migrations)
- Tasks 4 + 6 + 7 (independent code, after Task 3)
- Tasks 5 + 8 (after their respective dependencies)
