# Referral Checkout Integration — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Integrate referral codes into the existing checkout flow so buyers can apply an affiliate/referrer code in the same field as coupons, receiving a tier-based discount, with commission tracking on order creation.

**Architecture:** Unified code input field in `CheckoutSummaryPanel` validates as coupon first, then referral code. `CheckoutContext` tracks referral state alongside coupon state (mutually exclusive). `useCreateOrder` saves `referral_code` on the order and calls `referral-commission` edge function (fire-and-forget). New `useValidateReferralCode` hook handles referral-specific validation (affiliate status, tier discount, self-purchase block, referrer first-purchase rule).

**Tech Stack:** React 19, TypeScript, Supabase JS, React Query, Vitest + React Testing Library

**Spec:** `docs/superpowers/specs/2026-04-01-referral-checkout-integration-design.md`

---

### Task 1: Database migration — add `buyer_discount_percent` and `custom_discount_rate`

**Files:**
- Create: `supabase/migrations/20260401300000_checkout_referral_integration.sql`

- [ ] **Step 1: Create migration file**

```sql
-- =====================================================
-- Checkout referral integration
-- 1. Add buyer_discount_percent to affiliate_tiers
-- 2. Add custom_discount_rate to affiliate_profiles
-- 3. Update trigger to protect custom_discount_rate
-- =====================================================

-- 1. Buyer discount column on tiers
ALTER TABLE affiliate_tiers
  ADD COLUMN IF NOT EXISTS buyer_discount_percent NUMERIC(5,2) NOT NULL DEFAULT 0;

UPDATE affiliate_tiers SET buyer_discount_percent = 5 WHERE name = 'Bronze';
UPDATE affiliate_tiers SET buyer_discount_percent = 7 WHERE name = 'Prata';
UPDATE affiliate_tiers SET buyer_discount_percent = 10 WHERE name = 'Ouro';

-- 2. Custom discount rate on profiles (for influencers/partners)
ALTER TABLE affiliate_profiles
  ADD COLUMN IF NOT EXISTS custom_discount_rate NUMERIC(5,2) NULL
  CHECK (custom_discount_rate <= 15);

-- 3. Update trigger to also protect custom_discount_rate
CREATE OR REPLACE FUNCTION protect_affiliate_profile_columns()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
BEGIN
  IF COALESCE(current_setting('request.jwt.claim.role', true), '') = 'service_role' THEN
    RETURN NEW;
  END IF;
  IF current_setting('request.jwt.claim.role', true) IS NULL THEN
    RETURN NEW;
  END IF;

  IF NEW.status IS DISTINCT FROM OLD.status THEN
    RAISE EXCEPTION 'Cannot modify status';
  END IF;
  IF NEW.balance IS DISTINCT FROM OLD.balance THEN
    RAISE EXCEPTION 'Cannot modify balance';
  END IF;
  IF NEW.pending_balance IS DISTINCT FROM OLD.pending_balance THEN
    RAISE EXCEPTION 'Cannot modify pending_balance';
  END IF;
  IF NEW.total_sales_count IS DISTINCT FROM OLD.total_sales_count THEN
    RAISE EXCEPTION 'Cannot modify total_sales_count';
  END IF;
  IF NEW.total_sales_amount IS DISTINCT FROM OLD.total_sales_amount THEN
    RAISE EXCEPTION 'Cannot modify total_sales_amount';
  END IF;
  IF NEW.tier_id IS DISTINCT FROM OLD.tier_id THEN
    RAISE EXCEPTION 'Cannot modify tier_id';
  END IF;
  IF NEW.custom_commission_rate IS DISTINCT FROM OLD.custom_commission_rate THEN
    RAISE EXCEPTION 'Cannot modify custom_commission_rate';
  END IF;
  IF NEW.custom_discount_rate IS DISTINCT FROM OLD.custom_discount_rate THEN
    RAISE EXCEPTION 'Cannot modify custom_discount_rate';
  END IF;
  IF NEW.approved_at IS DISTINCT FROM OLD.approved_at THEN
    RAISE EXCEPTION 'Cannot modify approved_at';
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_protect_affiliate_profile ON affiliate_profiles;

CREATE TRIGGER trg_protect_affiliate_profile
  BEFORE UPDATE ON affiliate_profiles
  FOR EACH ROW
  EXECUTE FUNCTION protect_affiliate_profile_columns();
```

- [ ] **Step 2: Run migration via Supabase MCP or SQL editor**

Run the SQL in the Supabase dashboard SQL editor. Confirm no errors.

- [ ] **Step 3: Verify columns exist**

Run in SQL editor:
```sql
SELECT name, commission_percent, buyer_discount_percent FROM affiliate_tiers ORDER BY sort_order;
```
Expected:
| name | commission_percent | buyer_discount_percent |
|------|-------------------|----------------------|
| Bronze | 3.00 | 5.00 |
| Prata | 5.00 | 7.00 |
| Ouro | 7.00 | 10.00 |

- [ ] **Step 4: Commit**

```bash
git add supabase/migrations/20260401300000_checkout_referral_integration.sql
git commit -m "feat(referral): add buyer_discount_percent and custom_discount_rate columns"
```

---

### Task 2: Update `AffiliateTier` type to include `buyer_discount_percent`

**Files:**
- Modify: `src/hooks/referral/use-affiliate-profile.ts:27-33`

- [ ] **Step 1: Update the AffiliateTier interface**

In `src/hooks/referral/use-affiliate-profile.ts`, update the `AffiliateTier` interface:

```typescript
export interface AffiliateTier {
  id: string;
  name: string;
  commission_percent: number;
  buyer_discount_percent: number;
  min_sales_count: number;
  sort_order: number;
}
```

- [ ] **Step 2: Update the AffiliateProfile interface**

In the same file, add `custom_discount_rate` to `AffiliateProfile`:

```typescript
export interface AffiliateProfile {
  id: string;
  user_id: string;
  type: 'affiliate' | 'referrer';
  status: 'pending' | 'approved' | 'rejected' | 'suspended';
  tier_id: string | null;
  custom_commission_rate: number | null;
  custom_discount_rate: number | null;
  pix_key: string | null;
  referral_code: string;
  total_sales_count: number;
  total_sales_amount: number;
  balance: number;
  pending_balance: number;
  created_at: string;
  approved_at: string | null;
}
```

- [ ] **Step 3: Commit**

```bash
git add src/hooks/referral/use-affiliate-profile.ts
git commit -m "feat(referral): add buyer_discount_percent and custom_discount_rate to types"
```

---

### Task 3: Create `useValidateReferralCode` hook

**Files:**
- Create: `src/hooks/referral/use-validate-referral-code.ts`

- [ ] **Step 1: Create the hook file**

```typescript
/**
 * useValidateReferralCode — Validates a referral code in checkout.
 * Checks: code exists + active, affiliate approved, not self-purchase,
 * referrer first-purchase-only rule. Returns discount info.
 */

import { useCallback } from 'react';
import { supabase } from '@lib/supabase';
import { useAuthSupabase } from '@hooks/auth/use-auth-supabase';

export interface ReferralValidationResult {
  affiliateId: string;
  code: string;
  discountPercent: number;
  discountAmount: number;
  affiliateName: string;
}

const REFERRER_DISCOUNT_PERCENT = 10;

export const useValidateReferralCode = () => {
  const { user } = useAuthSupabase();

  const validateReferralCode = useCallback(async (
    code: string,
    subtotal: number,
  ): Promise<ReferralValidationResult> => {
    if (!user) throw new Error('Faça login para aplicar um código');

    // 1. Find referral code
    const { data: refCode, error: refError } = await supabase
      .from('referral_codes')
      .select('id, affiliate_id, is_active')
      .eq('code', code.toUpperCase())
      .eq('is_active', true)
      .maybeSingle();

    if (refError || !refCode) {
      throw new Error('Código inválido');
    }

    // 2. Fetch affiliate profile with tier
    const { data: affiliate, error: affError } = await supabase
      .from('affiliate_profiles')
      .select(`
        id,
        user_id,
        type,
        status,
        tier_id,
        custom_discount_rate,
        referral_code
      `)
      .eq('id', refCode.affiliate_id)
      .single();

    if (affError || !affiliate) {
      throw new Error('Código inválido');
    }

    // 3. Check affiliate is approved
    if (affiliate.status !== 'approved') {
      throw new Error('Código inválido');
    }

    // 4. Block self-purchase
    if (affiliate.user_id === user.id) {
      throw new Error('Você não pode usar seu próprio código');
    }

    // 5. Determine discount percent
    let discountPercent: number;

    if (affiliate.type === 'referrer') {
      // Referrer: 10% fixed, first purchase only
      const { count: orderCount } = await supabase
        .from('orders')
        .select('id', { count: 'exact', head: true })
        .eq('user_id', user.id)
        .eq('payment_status', 'PAID');

      if (orderCount !== null && orderCount > 0) {
        throw new Error('Este código é válido apenas para a primeira compra');
      }

      discountPercent = REFERRER_DISCOUNT_PERCENT;
    } else {
      // Affiliate: custom_discount_rate or tier.buyer_discount_percent
      if (affiliate.custom_discount_rate !== null) {
        discountPercent = Number(affiliate.custom_discount_rate);
      } else if (affiliate.tier_id) {
        const { data: tier } = await supabase
          .from('affiliate_tiers')
          .select('buyer_discount_percent')
          .eq('id', affiliate.tier_id)
          .single();

        discountPercent = tier ? Number(tier.buyer_discount_percent) : 0;
      } else {
        discountPercent = 0;
      }
    }

    if (discountPercent <= 0) {
      throw new Error('Código inválido');
    }

    // 6. Calculate discount amount
    const discountAmount = Math.round(subtotal * (discountPercent / 100) * 100) / 100;

    // 7. Get affiliate name for display
    const { data: userData } = await supabase
      .from('users')
      .select('name')
      .eq('id', affiliate.user_id)
      .maybeSingle();

    const firstName = (userData?.name || '').split(' ')[0] || 'Indicador';

    return {
      affiliateId: affiliate.id,
      code: code.toUpperCase(),
      discountPercent,
      discountAmount: Math.min(discountAmount, subtotal),
      affiliateName: firstName,
    };
  }, [user]);

  return { validateReferralCode };
};
```

- [ ] **Step 2: Verify no lint errors**

Run: `npx eslint src/hooks/referral/use-validate-referral-code.ts --no-error-on-unmatched-pattern`

- [ ] **Step 3: Commit**

```bash
git add src/hooks/referral/use-validate-referral-code.ts
git commit -m "feat(referral): add useValidateReferralCode hook for checkout validation"
```

---

### Task 4: Update `CheckoutContext` with referral state

**Files:**
- Modify: `src/contexts/CheckoutContext.tsx`

- [ ] **Step 1: Add referral fields to CheckoutState**

In `src/contexts/CheckoutContext.tsx`, update the `CheckoutState` interface (line 6-15):

```typescript
export interface CheckoutState {
  selectedAddressId: string | null;
  selectedShippingId: string | null;
  selectedShippingName: string | null;
  shippingCost: number;
  shippingEstimatedDays: number | null;
  couponCode: string | null;
  couponSubsidyType: 'seller' | 'platform' | null;
  discountAmount: number;
  referralCode: string | null;
  referralAffiliateId: string | null;
  referralDiscountAmount: number;
}
```

- [ ] **Step 2: Add referral functions to CheckoutContextType**

Update the `CheckoutContextType` interface (line 17-24):

```typescript
interface CheckoutContextType {
  state: CheckoutState;
  setAddress: (addressId: string) => void;
  setShipping: (shippingId: string, cost: number, name?: string, estimatedDays?: number) => void;
  applyCoupon: (code: string, discount: number, subsidyType: 'seller' | 'platform') => void;
  removeCoupon: () => void;
  applyReferral: (code: string, discount: number, affiliateId: string) => void;
  removeReferral: () => void;
  isStep1Valid: () => boolean;
}
```

- [ ] **Step 3: Add initial state for referral fields**

In the `useState` initializer (line 29-38), add the new fields:

```typescript
const [state, setState] = useState<CheckoutState>({
  selectedAddressId: null,
  selectedShippingId: null,
  selectedShippingName: null,
  shippingCost: 0,
  shippingEstimatedDays: null,
  couponCode: null,
  couponSubsidyType: null,
  discountAmount: 0,
  referralCode: null,
  referralAffiliateId: null,
  referralDiscountAmount: 0,
});
```

- [ ] **Step 4: Update applyCoupon to clear referral**

Update the `applyCoupon` callback (line 137) to clear referral state when a coupon is applied:

```typescript
const applyCoupon = useCallback(async (code: string, discount: number, subsidyType: 'seller' | 'platform') => {
  setState(prev => ({
    ...prev,
    couponCode: code,
    couponSubsidyType: subsidyType,
    discountAmount: discount,
    // Clear referral — mutually exclusive
    referralCode: null,
    referralAffiliateId: null,
    referralDiscountAmount: 0,
  }));

  // Trackear coupon_applied
  try {
    const sellerId = await getSellerIdFromCart();
    trackEvent({
      event_type: 'coupon_applied',
      seller_id: sellerId || undefined,
      event_data: {
        coupon_code: code,
        discount_amount: discount,
        cart_value: totalPrice,
        cart_value_after_discount: totalPrice - discount
      }
    });
    console.log('✅ [CheckoutContext] coupon_applied trackeado:', code);
  } catch (error) {
    console.error('❌ Erro ao trackear coupon_applied:', error);
  }
}, [trackEvent, totalPrice, getSellerIdFromCart]);
```

- [ ] **Step 5: Add applyReferral callback**

Add after the `removeCoupon` callback (after line 192):

```typescript
const applyReferral = useCallback(async (code: string, discount: number, affiliateId: string) => {
  setState(prev => ({
    ...prev,
    // Clear coupon — mutually exclusive
    couponCode: null,
    couponSubsidyType: null,
    // Set referral
    referralCode: code,
    referralAffiliateId: affiliateId,
    referralDiscountAmount: discount,
    discountAmount: discount,
  }));

  // Track referral_applied
  try {
    const sellerId = await getSellerIdFromCart();
    trackEvent({
      event_type: 'referral_applied',
      seller_id: sellerId || undefined,
      event_data: {
        referral_code: code,
        discount_amount: discount,
        cart_value: totalPrice,
        cart_value_after_discount: totalPrice - discount
      }
    });
  } catch (error) {
    console.error('❌ Erro ao trackear referral_applied:', error);
  }
}, [trackEvent, totalPrice, getSellerIdFromCart]);

const removeReferral = useCallback(async () => {
  const codeToTrack = state.referralCode;

  setState(prev => ({
    ...prev,
    referralCode: null,
    referralAffiliateId: null,
    referralDiscountAmount: 0,
    discountAmount: 0,
  }));

  if (codeToTrack) {
    try {
      const sellerId = await getSellerIdFromCart();
      trackEvent({
        event_type: 'referral_removed',
        seller_id: sellerId || undefined,
        event_data: {
          referral_code: codeToTrack,
          reason: 'user_action',
          cart_value: totalPrice
        }
      });
    } catch (error) {
      console.error('❌ Erro ao trackear referral_removed:', error);
    }
  }
}, [trackEvent, state.referralCode, totalPrice, getSellerIdFromCart]);
```

- [ ] **Step 6: Update removeCoupon to also clear referral discount**

The existing `removeCoupon` (line 164) already sets `discountAmount: 0`, which is correct. No change needed.

- [ ] **Step 7: Add applyReferral and removeReferral to provider value**

Update the `value` prop of `CheckoutContext.Provider` (line 202-211):

```typescript
<CheckoutContext.Provider
  value={{
    state,
    setAddress,
    setShipping,
    applyCoupon,
    removeCoupon,
    applyReferral,
    removeReferral,
    isStep1Valid,
  }}
>
  {children}
</CheckoutContext.Provider>
```

- [ ] **Step 8: Commit**

```bash
git add src/contexts/CheckoutContext.tsx
git commit -m "feat(referral): add referral state and actions to CheckoutContext"
```

---

### Task 5: Update `CheckoutSummaryPanel` with cascading validation

**Files:**
- Modify: `src/components/checkout/CheckoutSummaryPanel.tsx`

- [ ] **Step 1: Add imports and hook**

Update imports at top of file (line 1-10):

```typescript
import React, { useState, useEffect, useRef, useCallback } from 'react';
import { Link } from 'react-router-dom';
import { FiChevronDown, FiChevronUp } from 'react-icons/fi';
import { useCart } from '@contexts/CartContext';
import { useCheckoutContext } from '@contexts/CheckoutContext';
import { useValidateCoupon } from '@hooks/checkout/useValidateCoupon';
import { useValidateReferralCode } from '@hooks/referral/use-validate-referral-code';
import { getSavedReferralCode } from '@hooks/referral/use-referral-tracking';
import { PENDING_COUPON_KEY } from '@components/coupons/CouponCard';
import { formatCurrency } from '@utils/formatters';
import { ROUTES } from '@constants/routes';
import s from './CheckoutSummaryPanel.module.css';
```

- [ ] **Step 2: Add referral hooks and state inside the component**

After line 19 (`const { validateCoupon } = useValidateCoupon();`), add:

```typescript
const { validateReferralCode } = useValidateReferralCode();
const { state, applyCoupon, removeCoupon, applyReferral, removeReferral } = useCheckoutContext();
```

And update line 18 to destructure the new functions:

```typescript
const { state, applyCoupon, removeCoupon, applyReferral, removeReferral } = useCheckoutContext();
```

- [ ] **Step 3: Update handleApplyCoupon to cascade into referral validation**

Replace the `handleApplyCoupon` function (lines 32-52) with cascading logic:

```typescript
const handleApplyCode = useCallback(async (code: string) => {
  const trimmed = code.trim().toUpperCase();
  if (!trimmed) {
    setCouponError('Por favor, insira um código');
    return;
  }

  setCouponLoading(true);
  setCouponError(null);

  try {
    // Try as coupon first
    const result = await validateCoupon(trimmed, checkoutItems);
    applyCoupon(trimmed, result.discountAmount, result.subsidyType);
    setCouponInput('');
    setCouponExpanded(false);
    return;
  } catch {
    // Not a valid coupon — try as referral code
  }

  try {
    const refResult = await validateReferralCode(trimmed, checkoutTotalPrice);
    applyReferral(trimmed, refResult.discountAmount, refResult.affiliateId);
    setCouponInput('');
    setCouponExpanded(false);
  } catch (err) {
    setCouponError(err instanceof Error ? err.message : 'Código inválido');
  } finally {
    setCouponLoading(false);
  }
}, [validateCoupon, validateReferralCode, checkoutItems, checkoutTotalPrice, applyCoupon, applyReferral]);
```

- [ ] **Step 4: Update auto-apply effect**

Replace the auto-apply effect (lines 55-68). It should handle both pending coupons and saved referral codes:

```typescript
// Auto-fill from saved referral code (pre-fill only, don't auto-apply)
useEffect(() => {
  if (state.couponCode || state.referralCode || hasAutoApplied.current) return;
  try {
    // First check pending coupon
    const pending = localStorage.getItem(PENDING_COUPON_KEY);
    if (pending) {
      localStorage.removeItem(PENDING_COUPON_KEY);
      hasAutoApplied.current = true;
      setCouponLoading(true);
      handleApplyCode(pending).finally(() => setCouponLoading(false));
      return;
    }
    // Then check saved referral code — pre-fill only
    const savedRef = getSavedReferralCode();
    if (savedRef) {
      hasAutoApplied.current = true;
      setCouponInput(savedRef);
      setCouponExpanded(true);
    }
  } catch {
    // localStorage blocked
  }
}, [state.couponCode, state.referralCode, handleApplyCode]);
```

- [ ] **Step 5: Update the coupon block to handle both states**

Replace the `couponBlock` section (lines 121-175):

```typescript
const isCodeApplied = !!(state.couponCode || state.referralCode);
const appliedCode = state.couponCode || state.referralCode;
const appliedLabel = state.referralCode ? 'Código de indicação aplicado' : undefined;

const handleRemoveCode = useCallback(() => {
  if (state.referralCode) {
    removeReferral();
  } else {
    removeCoupon();
  }
}, [state.referralCode, removeCoupon, removeReferral]);

const couponBlock = (
  <div className={s['coupon-area']}>
    {isCodeApplied ? (
      <div className={s['coupon-applied']}>
        <div className={s['coupon-applied-info']}>
          <span className={s['coupon-applied-code']}>
            {appliedLabel ? `${appliedLabel} — ` : ''}{appliedCode}
          </span>
          <span className={s['coupon-applied-discount']}>
            -{formatCurrency(state.discountAmount)}
          </span>
        </div>
        <button className={s['coupon-remove-btn']} onClick={handleRemoveCode}>
          Remover
        </button>
      </div>
    ) : (
      <>
        {!couponExpanded && (
          <button
            className={s['coupon-trigger']}
            onClick={() => setCouponExpanded(true)}
          >
            Tem cupom ou código de indicação?
          </button>
        )}
        {couponExpanded && (
          <div className={s['coupon-input-row']}>
            <input
              type="text"
              className={s['coupon-input']}
              placeholder="Código do cupom ou indicação"
              value={couponInput}
              onChange={(e) => {
                setCouponInput(e.target.value);
                setCouponError(null);
              }}
              onKeyDown={(e) => {
                if (e.key === 'Enter') handleApplyCode(couponInput);
              }}
              disabled={couponLoading}
              autoFocus
            />
            <button
              className={s['coupon-apply-btn']}
              onClick={() => handleApplyCode(couponInput)}
              disabled={couponLoading || !couponInput.trim()}
            >
              {couponLoading ? '...' : 'Aplicar'}
            </button>
          </div>
        )}
        {couponError && <p className={s['coupon-error']}>{couponError}</p>}
      </>
    )}
  </div>
);
```

- [ ] **Step 6: Update discount row in totalsBlock**

Update the discount row (lines 112-117) to show the correct code:

```typescript
{state.discountAmount > 0 && (
  <div className={`${s['totals-row']} ${s['discount-row']}`}>
    <span>Desconto{appliedCode ? ` (${appliedCode})` : ''}</span>
    <span>-{formatCurrency(state.discountAmount)}</span>
  </div>
)}
```

Note: `appliedCode` is defined inside the component but outside `couponBlock`. Move the `appliedCode` definition to before `totalsBlock`:

```typescript
const appliedCode = state.couponCode || state.referralCode;
```

- [ ] **Step 7: Update all references from `handleApplyCoupon` to `handleApplyCode`**

Search and replace in the file: any remaining references to `handleApplyCoupon` should be `handleApplyCode`.

- [ ] **Step 8: Verify no lint errors**

Run: `npx eslint src/components/checkout/CheckoutSummaryPanel.tsx --no-error-on-unmatched-pattern`

- [ ] **Step 9: Commit**

```bash
git add src/components/checkout/CheckoutSummaryPanel.tsx
git commit -m "feat(referral): add cascading coupon/referral validation in checkout"
```

---

### Task 6: Update `useCreateOrder` to save referral_code and trigger commission

**Files:**
- Modify: `src/hooks/checkout/useCreateOrder.ts`

- [ ] **Step 1: Add referral fields to CreateOrderData**

Update the `CreateOrderData` interface (lines 6-18):

```typescript
export interface CreateOrderData {
  cartItems: CartItem[];
  subtotal: number;
  shippingAddressId: string;
  shippingCost: number;
  shippingOptionId: string;
  shippingOptionName?: string | null;
  shippingEstimatedDays?: number | null;
  couponCode?: string | null;
  discountAmount: number;
  couponSubsidyType?: 'seller' | 'platform' | null;
  customerNotes?: string;
  referralCode?: string | null;
  referralAffiliateId?: string | null;
}
```

- [ ] **Step 2: Add referral_code to order insert**

In the order insert (line 93-118), add `referral_code` field. Update the insert object — add after `coupon_discount_amount` (line 109):

Replace lines 108-111:
```typescript
          coupon_code: data.couponCode || null,
          coupon_discount_amount: data.discountAmount || 0,
          seller_subsidy: isSellerCoupon ? data.discountAmount : 0,
          platform_subsidy: isSellerCoupon ? 0 : (data.discountAmount || 0),
```

With:
```typescript
          coupon_code: data.couponCode || null,
          referral_code: data.referralCode || null,
          coupon_discount_amount: data.couponCode ? (data.discountAmount || 0) : 0,
          seller_subsidy: isSellerCoupon ? data.discountAmount : 0,
          platform_subsidy: data.referralCode
            ? data.discountAmount
            : (isSellerCoupon ? 0 : (data.discountAmount || 0)),
```

Note: When a referral code is used, the discount is always platform-subsidized (not seller).

- [ ] **Step 3: Add referral commission call after order creation**

Add after the coupon application block (after line 294, before the final success log):

```typescript
      // 7. Trigger referral commission (fire-and-forget)
      if (data.referralCode && data.referralAffiliateId) {
        console.log('🔗 Registrando comissão de referral...');

        const orderAmount = data.subtotal - data.discountAmount;

        supabase.functions
          .invoke('referral-commission', {
            body: {
              orderId: order.id,
              referralCode: data.referralCode,
              affiliateId: data.referralAffiliateId,
              orderAmount,
            },
          })
          .then(({ error: fnError }) => {
            if (fnError) {
              console.warn('⚠️ Erro ao chamar referral-commission (não bloqueia pedido):', fnError.message);
            } else {
              console.log('✅ Comissão de referral registrada');
            }
          });

        // Update referral_tracking with converted_order_id
        try {
          const visitorId = localStorage.getItem('modify_visitor_id');
          if (visitorId) {
            await supabase
              .from('referral_tracking')
              .update({ converted_order_id: order.id })
              .eq('referral_code', data.referralCode)
              .eq('visitor_id', visitorId)
              .is('converted_order_id', null);
          }
        } catch (trackErr) {
          console.warn('⚠️ Erro ao atualizar referral_tracking:', trackErr);
        }

        // Clear saved referral from localStorage
        try {
          localStorage.removeItem('modify_referral');
        } catch {
          // localStorage blocked
        }
      }
```

- [ ] **Step 4: Skip coupon_usage insert when it's a referral code**

Update the coupon block (lines 257-294) to only run when it's an actual coupon, not a referral:

Replace line 258:
```typescript
      if (data.couponCode && data.discountAmount > 0) {
```

With:
```typescript
      if (data.couponCode && !data.referralCode && data.discountAmount > 0) {
```

- [ ] **Step 5: Commit**

```bash
git add src/hooks/checkout/useCreateOrder.ts
git commit -m "feat(referral): save referral_code on order and trigger commission"
```

---

### Task 7: Update `CheckoutPaymentStepV2` to pass referral data

**Files:**
- Modify: `src/components/checkout/CheckoutPaymentStepV2.tsx`

- [ ] **Step 1: Pass referral fields to createOrder**

In the `prepareOrder` function (around line 192), update the `createOrder` call to include referral data:

```typescript
      const order = await createOrder({
        cartItems,
        subtotal: totalPrice,
        shippingAddressId: state.selectedAddressId!,
        shippingCost: state.shippingCost,
        shippingOptionId: state.selectedShippingId!,
        shippingOptionName: state.selectedShippingName,
        shippingEstimatedDays: state.shippingEstimatedDays,
        couponCode: state.couponCode,
        discountAmount: state.discountAmount,
        couponSubsidyType: state.couponSubsidyType,
        customerNotes,
        referralCode: state.referralCode,
        referralAffiliateId: state.referralAffiliateId,
      });
```

- [ ] **Step 2: Commit**

```bash
git add src/components/checkout/CheckoutPaymentStepV2.tsx
git commit -m "feat(referral): pass referral data through payment step to order creation"
```

---

### Task 8: Verify build and run smoke test

**Files:** None (verification only)

- [ ] **Step 1: Run lint**

Run: `npm run lint`
Expected: No new errors.

- [ ] **Step 2: Run build**

Run: `npm run build`
Expected: Build succeeds with no TypeScript errors.

- [ ] **Step 3: Run existing tests**

Run: `npm run test`
Expected: All existing tests pass (no regressions).

- [ ] **Step 4: Manual smoke test (if dev server available)**

Run: `npm run dev`

1. Navigate to checkout with items in cart
2. Verify "Tem cupom ou código de indicação?" button appears
3. Click it — verify input field appears with placeholder "Código do cupom ou indicação"
4. Type an invalid code → verify "Código inválido" error
5. If you have a test coupon code, verify it still works normally

- [ ] **Step 5: Final commit if any fixes needed**

```bash
git add -A
git commit -m "fix(referral): address lint/build issues from checkout integration"
```
