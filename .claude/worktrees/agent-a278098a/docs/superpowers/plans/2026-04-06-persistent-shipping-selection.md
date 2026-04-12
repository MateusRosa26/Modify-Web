# Persistent Shipping Selection — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Allow users to select a shipping option during quote (product page / cart drawer), persist it in localStorage, and auto-select it in checkout.

**Architecture:** A shared hook `useShippingSelection` manages an array of per-seller selections in localStorage (key `modify:shipping-selection`, 30min expiry). Product page and CartDrawer add radio buttons to quote results. CheckoutShippingSection reads the saved selection and auto-selects the matching option after fresh quote arrives.

**Tech Stack:** React 19, TypeScript, localStorage, existing Melhor Envio edge function

**Spec:** `docs/superpowers/specs/2026-04-06-persistent-shipping-selection-design.md`

---

## File Structure

| Action | File | Responsibility |
|--------|------|----------------|
| Create | `src/hooks/shipping/useShippingSelection.ts` | Hook: read/write/clear shipping selections in localStorage |
| Modify | `src/pages/product/ProductDetailsPage.tsx` | Extract `id` from quote, add radio buttons, call hook |
| Modify | `src/pages/product/ProductDetailsPage.css` | Styles for radio selection in shipping quote |
| Modify | `src/components/cart/CartDrawer/CartDrawer.tsx` | Extract `id` from quote, add `sellerId` to groups, add radios, call hook |
| Modify | `src/components/cart/CartDrawer/CartDrawer.module.css` | Styles for radio selection in cart shipping |
| Modify | `src/components/checkout/CheckoutShippingSection.tsx` | Read saved selection, auto-select matching option |
| Modify | `src/pages/checkout/CheckoutPageV2.tsx` | Pass `sellerId` prop, clear selection on purchase success |

---

### Task 1: Create `useShippingSelection` hook

**Files:**
- Create: `src/hooks/shipping/useShippingSelection.ts`

- [ ] **Step 1: Create the hook file with types and full implementation**

```typescript
// src/hooks/shipping/useShippingSelection.ts
import { useState, useCallback } from 'react';

const STORAGE_KEY = 'modify:shipping-selection';
const EXPIRY_MS = 30 * 60 * 1000; // 30 minutes

export interface ShippingSelectionEntry {
  sellerId: string;
  source: 'product' | 'cart';
  shippingId: string;
  cost: number;
  name: string;
  company: string;
  estimatedDays: number;
  cep: string;
  savedAt: number;
}

function readStorage(): ShippingSelectionEntry[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as ShippingSelectionEntry[];
    if (!Array.isArray(parsed)) return [];
    const now = Date.now();
    return parsed.filter(e => now - e.savedAt < EXPIRY_MS);
  } catch {
    return [];
  }
}

function writeStorage(entries: ShippingSelectionEntry[]) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(entries));
  } catch { /* localStorage full — ignore */ }
}

export function useShippingSelection() {
  const [selections, setSelections] = useState<ShippingSelectionEntry[]>(() => readStorage());

  const getSelection = useCallback((sellerId: string): ShippingSelectionEntry | null => {
    const now = Date.now();
    const entry = selections.find(e => e.sellerId === sellerId);
    if (!entry) return null;
    if (now - entry.savedAt >= EXPIRY_MS) return null;
    return entry;
  }, [selections]);

  const selectShipping = useCallback((
    entry: Omit<ShippingSelectionEntry, 'savedAt'>,
  ) => {
    if (!entry.sellerId) return; // guard: no seller

    setSelections(prev => {
      const now = Date.now();
      const filtered = prev.filter(e => now - e.savedAt < EXPIRY_MS);

      // If source=product and cart selection exists for same seller, ignore
      const existing = filtered.find(e => e.sellerId === entry.sellerId);
      if (entry.source === 'product' && existing?.source === 'cart') return filtered;

      // Replace any existing entry for this seller
      const next = filtered.filter(e => e.sellerId !== entry.sellerId);
      next.push({ ...entry, savedAt: now });
      writeStorage(next);
      return next;
    });
  }, []);

  const clearSelection = useCallback((sellerId: string) => {
    setSelections(prev => {
      const next = prev.filter(e => e.sellerId !== sellerId);
      writeStorage(next);
      return next;
    });
  }, []);

  const clearAll = useCallback(() => {
    writeStorage([]);
    setSelections([]);
  }, []);

  return { selections, getSelection, selectShipping, clearSelection, clearAll };
}
```

- [ ] **Step 2: Verify TypeScript compiles**

Run: `npx tsc --noEmit`
Expected: no errors

- [ ] **Step 3: Commit**

```bash
git add src/hooks/shipping/useShippingSelection.ts
git commit -m "feat(shipping): add useShippingSelection hook with localStorage persistence"
```

---

### Task 2: Add shipping selection to ProductDetailsPage

**Files:**
- Modify: `src/pages/product/ProductDetailsPage.tsx`
- Modify: `src/pages/product/ProductDetailsPage.css`

- [ ] **Step 1: Update the shipping result type to include `id`**

In `ProductDetailsPage.tsx`, change the `shippingResult` state type (around line 286) and the `handleCalculateShipping` function (around line 647) to extract `id` from the edge function response.

Find:
```typescript
  const [shippingResult, setShippingResult] = useState<{
    cheapest: { name: string; price: number; delivery_time: number; company?: string };
    fastest?: { name: string; price: number; delivery_time: number; company?: string };
  } | null>(null);
```

Replace with:
```typescript
  const [shippingResult, setShippingResult] = useState<{
    cheapest: { id: string; name: string; price: number; delivery_time: number; company?: string };
    fastest?: { id: string; name: string; price: number; delivery_time: number; company?: string };
  } | null>(null);
  const [selectedShippingId, setSelectedShippingId] = useState<string | null>(null);
```

- [ ] **Step 2: Import the hook and initialize**

Add import at top:
```typescript
import { useShippingSelection } from '@hooks/shipping/useShippingSelection';
```

Inside the component, after the existing `useMelhorEnvio()` call (around line 290):
```typescript
  const { getSelection, selectShipping } = useShippingSelection();
```

- [ ] **Step 3: Update `handleCalculateShipping` to extract `id`**

In `handleCalculateShipping`, change the type assertion for `d` (around line 647) to include `id`:

Find:
```typescript
      const d = result.data as {
        cheapest?: { name: string; price: number; delivery_time: number; company?: string };
        fastest?: { name: string; price: number; delivery_time: number; company?: string };
      } | null;
```

Replace with:
```typescript
      const d = result.data as {
        cheapest?: { id?: number; name: string; price: number; delivery_time: number; company?: string };
        fastest?: { id?: number; name: string; price: number; delivery_time: number; company?: string };
      } | null;
```

Update the `cheapest` object construction (around line 652) to include `id`:

Find:
```typescript
        const cheapest = {
          name: d.cheapest.name ?? 'Entrega econômica',
          price: Number(d.cheapest.price ?? 0),
          delivery_time: Number(d.cheapest.delivery_time ?? 0),
          company: typeof d.cheapest.company === 'string' ? d.cheapest.company : (d.cheapest.company as unknown as { name?: string })?.name,
        };
```

Replace with:
```typescript
        const cheapest = {
          id: String(d.cheapest.id ?? ''),
          name: d.cheapest.name ?? 'Entrega econômica',
          price: Number(d.cheapest.price ?? 0),
          delivery_time: Number(d.cheapest.delivery_time ?? 0),
          company: typeof d.cheapest.company === 'string' ? d.cheapest.company : (d.cheapest.company as unknown as { name?: string })?.name,
        };
```

Same for `fastestData` — add `id`:

Find (inside the fastestData ternary, around line 662):
```typescript
          name: d.fastest.name ?? 'Entrega rápida',
          price: Number(d.fastest.price ?? 0),
          delivery_time: Number(d.fastest.delivery_time ?? 0),
          company: typeof d.fastest.company === 'string' ? d.fastest.company : (d.fastest.company as unknown as { name?: string })?.name,
```

Replace with:
```typescript
          id: String(d.fastest.id ?? ''),
          name: d.fastest.name ?? 'Entrega rápida',
          price: Number(d.fastest.price ?? 0),
          delivery_time: Number(d.fastest.delivery_time ?? 0),
          company: typeof d.fastest.company === 'string' ? d.fastest.company : (d.fastest.company as unknown as { name?: string })?.name,
```

After `setShippingResult(...)` (around line 667), add auto-select from saved selection:
```typescript
        setShippingResult({ cheapest, fastest: fastestData });
        // Auto-select from saved selection if CEP matches
        const saved = product.seller_id ? getSelection(product.seller_id) : null;
        if (saved && saved.cep.replace(/\D/g, '') === cepDigits) {
          const matchId = saved.shippingId === cheapest.id ? cheapest.id : (fastestData?.id === saved.shippingId ? fastestData.id : null);
          setSelectedShippingId(matchId);
        } else {
          setSelectedShippingId(null);
        }
```

- [ ] **Step 4: Create a handler to select shipping and persist**

Add after `handleCalculateShipping`:
```typescript
  const handleSelectShipping = (option: { id: string; name: string; price: number; delivery_time: number; company?: string }) => {
    setSelectedShippingId(option.id);
    if (product.seller_id) {
      selectShipping({
        sellerId: product.seller_id,
        source: 'product',
        shippingId: option.id,
        cost: option.price,
        name: option.name,
        company: option.company ?? '',
        estimatedDays: option.delivery_time,
        cep: shippingCep.replace(/\D/g, ''),
      });
    }
  };
```

- [ ] **Step 5: Replace the text-only shipping results with selectable radio options**

Find the shipping result rendering block (around lines 925-948):
```typescript
              {shippingResult && (
                <div className="shipping-result">
                  {shippingResult.cheapest.price === 0 ? (
                    <p className="shipping-free-badge">
                      ✓ Frete grátis — até {shippingResult.cheapest.delivery_time}{' '}
                      {shippingResult.cheapest.delivery_time === 1 ? 'dia útil' : 'dias úteis'}
                      {shippingResult.cheapest.name && ` (${shippingResult.cheapest.name})`}
                    </p>
                  ) : (
                    <p className="shipping-result-item">
                      <strong>Econômico:</strong> {formatCurrency(shippingResult.cheapest.price)} — até{' '}
                      {shippingResult.cheapest.delivery_time}{' '}
                      {shippingResult.cheapest.delivery_time === 1 ? 'dia útil' : 'dias úteis'}
                      {shippingResult.cheapest.name && ` (${shippingResult.cheapest.name})`}
                    </p>
                  )}
                  {shippingResult.fastest && (
                    <p className="shipping-result-item">
                      <strong>Rápido:</strong> {formatCurrency(shippingResult.fastest.price)} — até {shippingResult.fastest.delivery_time} {shippingResult.fastest.delivery_time === 1 ? 'dia útil' : 'dias úteis'}
                      {shippingResult.fastest.name && ` (${shippingResult.fastest.name})`}
                    </p>
                  )}
                </div>
              )}
```

Replace with:
```tsx
              {shippingResult && (
                <div className="shipping-result">
                  {[shippingResult.cheapest, ...(shippingResult.fastest ? [shippingResult.fastest] : [])].map((option, idx) => (
                    <label
                      key={option.id || idx}
                      className={`shipping-result-option${selectedShippingId === option.id ? ' shipping-result-option--selected' : ''}`}
                      onClick={() => handleSelectShipping(option)}
                    >
                      <input
                        type="radio"
                        name="product-shipping"
                        checked={selectedShippingId === option.id}
                        onChange={() => handleSelectShipping(option)}
                      />
                      <span className="shipping-result-option__info">
                        <strong>{idx === 0 ? 'Econômico' : 'Rápido'}:</strong>{' '}
                        {option.price === 0 ? 'Grátis' : formatCurrency(option.price)} — até{' '}
                        {option.delivery_time} {option.delivery_time === 1 ? 'dia útil' : 'dias úteis'}
                        {option.name && ` (${option.name})`}
                      </span>
                    </label>
                  ))}
                </div>
              )}
```

- [ ] **Step 6: Add CSS for the selectable shipping options**

In `ProductDetailsPage.css`, add:
```css
.shipping-result-option {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 10px 12px;
  border: 1px solid #e5e5e5;
  border-radius: 8px;
  margin-bottom: 6px;
  cursor: pointer;
  transition: border-color 0.15s, background 0.15s;
}
.shipping-result-option:hover {
  border-color: #c9a88a;
}
.shipping-result-option--selected {
  border-color: #e6a57e;
  background: #fdf7f3;
}
.shipping-result-option input[type="radio"] {
  accent-color: #e6a57e;
  width: 16px;
  height: 16px;
  flex-shrink: 0;
}
.shipping-result-option__info {
  font-size: 0.9rem;
  color: #333;
}
```

- [ ] **Step 7: Verify TypeScript compiles**

Run: `npx tsc --noEmit`
Expected: no errors

- [ ] **Step 8: Commit**

```bash
git add src/hooks/shipping/useShippingSelection.ts src/pages/product/ProductDetailsPage.tsx src/pages/product/ProductDetailsPage.css
git commit -m "feat(shipping): add selectable shipping options on product page"
```

---

### Task 3: Add shipping selection to CartDrawer

**Files:**
- Modify: `src/components/cart/CartDrawer/CartDrawer.tsx`
- Modify: `src/components/cart/CartDrawer/CartDrawer.module.css`

- [ ] **Step 1: Update `groupCartBySeller` to include `sellerId`**

Find:
```typescript
function groupCartBySeller(items: CartItem[]): { sellerName: string; items: CartItem[] }[] {
  const map = new Map<string, CartItem[]>();
  for (const item of items) {
    const name = item.sellerName || 'Loja';
    if (!map.has(name)) map.set(name, []);
    map.get(name)!.push(item);
  }
  return Array.from(map.entries()).map(([sellerName, items]) => ({ sellerName, items }));
}
```

Replace with:
```typescript
function groupCartBySeller(items: CartItem[]): { sellerName: string; sellerId: string; items: CartItem[] }[] {
  const map = new Map<string, CartItem[]>();
  for (const item of items) {
    const name = item.sellerName || 'Loja';
    if (!map.has(name)) map.set(name, []);
    map.get(name)!.push(item);
  }
  return Array.from(map.entries()).map(([sellerName, items]) => ({
    sellerName,
    sellerId: items[0].sellerId,
    items,
  }));
}
```

- [ ] **Step 2: Import hook and add state**

Add import:
```typescript
import { useShippingSelection } from '@hooks/shipping/useShippingSelection';
```

Inside the component, after `const { getShippingQuotes } = useMelhorEnvio();` (line 53):
```typescript
  const { getSelection, selectShipping: saveShippingSelection } = useShippingSelection();
  const [selectedShippingBySeller, setSelectedShippingBySeller] = useState<Record<string, string>>({});
```

- [ ] **Step 3: Extract `id` in `handleCalculateShipping` and update result type**

Change the `shippingResultBySeller` state type (around line 50):

Find:
```typescript
  const [shippingResultBySeller, setShippingResultBySeller] = useState<
    { sellerName: string; cheapest: { name: string; price: number; delivery_time: number; company?: string }; fastest?: { name: string; price: number; delivery_time: number; company?: string } }[]
  >([]);
```

Replace with:
```typescript
  const [shippingResultBySeller, setShippingResultBySeller] = useState<
    { sellerName: string; sellerId: string; cheapest: { id: string; name: string; price: number; delivery_time: number; company?: string }; fastest?: { id: string; name: string; price: number; delivery_time: number; company?: string } }[]
  >([]);
```

In `handleCalculateShipping`, update the type assertion for `d` (line 110) to include `id`:
```typescript
        const d = result.data as {
          cheapest?: { id?: number; name: string; price: number; delivery_time: number; company?: string };
          fastest?: { id?: number; name: string; price: number; delivery_time: number; company?: string };
        } | null;
```

Add `id` to cheapest object (line 119):
```typescript
        const cheapest = {
          id: String(d.cheapest.id ?? ''),
          name: ...
```

Add `id` to fastestData (line 129):
```typescript
          id: String(d.fastest.id ?? ''),
          name: ...
```

Change the loop to use `sellerId` from the group (line 98):
```typescript
      for (const { sellerName, sellerId, items } of sellerGroups) {
```

Update the result push (line 134):
```typescript
        results.push({ sellerName, sellerId, cheapest, fastest: fastestData });
```

After `setShippingResultBySeller(results)` (line 136), auto-select from saved:
```typescript
      setShippingResultBySeller(results);
      // Auto-select from saved selections
      const cepDigits = shippingCep.replace(/\D/g, '');
      const autoSelected: Record<string, string> = {};
      for (const r of results) {
        const saved = getSelection(r.sellerId);
        if (saved && saved.cep.replace(/\D/g, '') === cepDigits) {
          if (saved.shippingId === r.cheapest.id) autoSelected[r.sellerId] = r.cheapest.id;
          else if (r.fastest?.id === saved.shippingId) autoSelected[r.sellerId] = r.fastest.id;
        }
      }
      setSelectedShippingBySeller(autoSelected);
```

- [ ] **Step 4: Add selection handler**

After `handleCalculateShipping`:
```typescript
  const handleSelectCartShipping = (
    sellerId: string,
    option: { id: string; name: string; price: number; delivery_time: number; company?: string },
  ) => {
    setSelectedShippingBySeller(prev => ({ ...prev, [sellerId]: option.id }));
    if (sellerId) {
      saveShippingSelection({
        sellerId,
        source: 'cart',
        shippingId: option.id,
        cost: option.price,
        name: option.name,
        company: option.company ?? '',
        estimatedDays: option.delivery_time,
        cep: shippingCep.replace(/\D/g, ''),
      });
    }
  };
```

- [ ] **Step 5: Replace text display with radio buttons**

Find the shipping results rendering (around lines 297-313):
```tsx
              {shippingResultBySeller.length > 0 && (
                <div className={s['cart-drawer-shipping-results']}>
                  {shippingResultBySeller.map(({ sellerName, cheapest, fastest }) => (
                    <div key={sellerName} className={s['cart-drawer-shipping-result']}>
                      <p className={s['cart-drawer-shipping-seller']}>{sellerName}</p>
                      <p className={s['cart-drawer-shipping-line']}>
                        <strong>Econômico:</strong> {formatCurrency(cheapest.price)} — até {cheapest.delivery_time} {cheapest.delivery_time === 1 ? 'dia útil' : 'dias úteis'}
                      </p>
                      {fastest && (
                        <p className={s['cart-drawer-shipping-line']}>
                          <strong>Rápido:</strong> {formatCurrency(fastest.price)} — até {fastest.delivery_time} {fastest.delivery_time === 1 ? 'dia útil' : 'dias úteis'}
                        </p>
                      )}
                    </div>
                  ))}
                </div>
              )}
```

Replace with:
```tsx
              {shippingResultBySeller.length > 0 && (
                <div className={s['cart-drawer-shipping-results']}>
                  {shippingResultBySeller.map(({ sellerName, sellerId, cheapest, fastest }) => (
                    <div key={sellerName} className={s['cart-drawer-shipping-result']}>
                      <p className={s['cart-drawer-shipping-seller']}>{sellerName}</p>
                      {[cheapest, ...(fastest ? [fastest] : [])].map((option, idx) => (
                        <label
                          key={option.id || idx}
                          className={`${s['cart-drawer-shipping-option']}${selectedShippingBySeller[sellerId] === option.id ? ` ${s['cart-drawer-shipping-option--selected']}` : ''}`}
                          onClick={() => handleSelectCartShipping(sellerId, option)}
                        >
                          <input
                            type="radio"
                            name={`cart-shipping-${sellerId}`}
                            checked={selectedShippingBySeller[sellerId] === option.id}
                            onChange={() => handleSelectCartShipping(sellerId, option)}
                          />
                          <span>
                            <strong>{idx === 0 ? 'Econômico' : 'Rápido'}:</strong>{' '}
                            {formatCurrency(option.price)} — até {option.delivery_time}{' '}
                            {option.delivery_time === 1 ? 'dia útil' : 'dias úteis'}
                          </span>
                        </label>
                      ))}
                    </div>
                  ))}
                </div>
              )}
```

- [ ] **Step 6: Add CSS for CartDrawer shipping selection**

In `CartDrawer.module.css`, add:
```css
.cart-drawer-shipping-option {
  display: flex;
  align-items: center;
  gap: 6px;
  padding: 8px 10px;
  border: 1px solid #e5e5e5;
  border-radius: 6px;
  margin-bottom: 4px;
  cursor: pointer;
  font-size: 0.85rem;
  transition: border-color 0.15s, background 0.15s;
}
.cart-drawer-shipping-option:hover {
  border-color: #c9a88a;
}
.cart-drawer-shipping-option--selected {
  border-color: #e6a57e;
  background: #fdf7f3;
}
.cart-drawer-shipping-option input[type="radio"] {
  accent-color: #e6a57e;
  width: 14px;
  height: 14px;
  flex-shrink: 0;
}
```

- [ ] **Step 7: Verify TypeScript compiles**

Run: `npx tsc --noEmit`
Expected: no errors

- [ ] **Step 8: Commit**

```bash
git add src/components/cart/CartDrawer/CartDrawer.tsx src/components/cart/CartDrawer/CartDrawer.module.css
git commit -m "feat(shipping): add selectable shipping options in CartDrawer"
```

---

### Task 4: Auto-select in CheckoutShippingSection + cleanup on purchase

**Files:**
- Modify: `src/components/checkout/CheckoutShippingSection.tsx`
- Modify: `src/pages/checkout/CheckoutPageV2.tsx`

- [ ] **Step 1: Add `sellerId` prop and auto-select logic to CheckoutShippingSection**

In `CheckoutShippingSection.tsx`, add imports and update the props interface:

```typescript
import React, { useEffect, useRef } from 'react';
import { useShippingCalculation } from '@hooks/checkout/useShippingCalculation';
import { useUserAddresses } from '@hooks/user/use-user-addresses';
import { useFreeShippingRule } from '@hooks/checkout/useFreeShippingRule';
import { useShippingSelection } from '@hooks/shipping/useShippingSelection';
import { formatCurrency } from '@utils/formatters';
import { formatDeliveryDate } from './CheckoutDeliveryDate';
import s from './CheckoutShippingSection.module.css';

interface CheckoutShippingSectionProps {
  selectedAddressId: string | null;
  selectedShippingId: string | null;
  sellerId: string | null;
  subtotal: number;
  onShippingSelect: (shippingId: string, price: number, name?: string, estimatedDays?: number) => void;
}
```

Update destructuring to include `sellerId`:
```typescript
export const CheckoutShippingSection: React.FC<CheckoutShippingSectionProps> = ({
  selectedAddressId,
  selectedShippingId,
  sellerId,
  subtotal,
  onShippingSelect,
}) => {
```

After the existing `useFreeShippingRule()` call, add auto-select logic:
```typescript
  const { getSelection } = useShippingSelection();
  const { addresses } = useUserAddresses();
  const hasAutoSelected = useRef(false);

  // Auto-select from saved shipping preference
  useEffect(() => {
    if (hasAutoSelected.current || isLoading || shippingOptions.length === 0 || !sellerId || selectedShippingId) return;

    const saved = getSelection(sellerId);
    if (!saved) return;

    // Validate CEP matches
    const address = addresses.find(a => a.id === selectedAddressId);
    if (!address) return;
    const addressCep = address.postal_code.replace(/\D/g, '');
    const savedCep = saved.cep.replace(/\D/g, '');
    if (addressCep !== savedCep) return;

    // Find matching option in fresh quote
    const match = shippingOptions.find(opt => opt.id === saved.shippingId);
    if (!match) return;

    hasAutoSelected.current = true;
    const fullName = match.company && match.name ? `${match.company} — ${match.name}` : (match.company || match.name);
    onShippingSelect(match.id, isFreeShipping ? 0 : match.price, fullName, match.estimatedDays);
  }, [isLoading, shippingOptions, sellerId, selectedShippingId, selectedAddressId, addresses, getSelection, onShippingSelect, isFreeShipping]);

  // Reset auto-select flag when address changes
  useEffect(() => {
    hasAutoSelected.current = false;
  }, [selectedAddressId]);
```

- [ ] **Step 2: Pass `sellerId` from CheckoutPageV2**

In `CheckoutPageV2.tsx`, add a query to get the sellerId from the first checkout item. After the existing `isSeller` query (around line 51):

```typescript
  const { data: checkoutSellerId = null } = useQuery({
    queryKey: ['checkout-seller-id', checkoutItems[0]?.productId],
    queryFn: async () => {
      const { data } = await supabase
        .from('products')
        .select('seller_id')
        .eq('id', checkoutItems[0].productId)
        .single();
      return data?.seller_id ?? null;
    },
    staleTime: Infinity,
    enabled: checkoutItems.length > 0,
  });
```

Update the `CheckoutShippingSection` usage (around line 205):

Find:
```tsx
              <CheckoutShippingSection
                selectedAddressId={checkoutState.selectedAddressId}
                selectedShippingId={checkoutState.selectedShippingId}
                subtotal={totalPrice}
                onShippingSelect={handleShippingSelect}
              />
```

Replace with:
```tsx
              <CheckoutShippingSection
                selectedAddressId={checkoutState.selectedAddressId}
                selectedShippingId={checkoutState.selectedShippingId}
                sellerId={checkoutSellerId}
                subtotal={totalPrice}
                onShippingSelect={handleShippingSelect}
              />
```

- [ ] **Step 3: Clear selection on successful purchase**

In `CheckoutPageV2.tsx`, import the hook:
```typescript
import { useShippingSelection } from '@hooks/shipping/useShippingSelection';
```

Inside the component, add:
```typescript
  const { clearSelection } = useShippingSelection();
```

The `handleSuccessNavigate` in `CheckoutPaymentStepV2.tsx` calls `removeFromCart` and `navigate`. But the clearing should happen at the checkout page level. The cleanest place is right after the cart items are removed. Find where checkout navigates on success — this is in `CheckoutPaymentStepV2.tsx` `handleSuccessNavigate` (line 229):

```typescript
  const handleSuccessNavigate = (orderId: string) => {
    cartItems.forEach(item => removeFromCart(item.id));
    setCheckoutScope(null);
    navigate(`/minha-conta/pedidos/${orderId}`);
  };
```

Since `CheckoutPaymentStepV2` is a child component without access to the sellerId query, the simplest approach is to clear the selection inside `CheckoutPageV2.tsx`. Add a `handlePurchaseComplete` wrapper or, simpler, clear inside a `useEffect` that watches for the checkout scope being cleared after items were present. Actually, the cleanest approach: import `useShippingSelection` in `CheckoutPaymentStepV2.tsx` and clear by seller. 

In `CheckoutPaymentStepV2.tsx`, add:
```typescript
import { useShippingSelection } from '@hooks/shipping/useShippingSelection';
```

Inside the component:
```typescript
  const { clearAll: clearShippingSelections } = useShippingSelection();
```

Update `handleSuccessNavigate`:
```typescript
  const handleSuccessNavigate = (orderId: string) => {
    cartItems.forEach(item => removeFromCart(item.id));
    setCheckoutScope(null);
    clearShippingSelections();
    navigate(`/minha-conta/pedidos/${orderId}`);
  };
```

- [ ] **Step 4: Verify TypeScript compiles**

Run: `npx tsc --noEmit`
Expected: no errors

- [ ] **Step 5: Commit**

```bash
git add src/components/checkout/CheckoutShippingSection.tsx src/pages/checkout/CheckoutPageV2.tsx src/components/checkout/CheckoutPaymentStepV2.tsx
git commit -m "feat(shipping): auto-select saved shipping in checkout, clear on purchase"
```

---

### Task 5: Manual testing & final verification

- [ ] **Step 1: Build check**

Run: `npm run build`
Expected: successful build, no errors

- [ ] **Step 2: Lint check**

Run: `npm run lint`
Expected: no new errors from our changes

- [ ] **Step 3: Final commit if any adjustments were needed**

```bash
git add -A
git commit -m "fix(shipping): address lint/build issues from shipping selection feature"
```
