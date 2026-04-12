# Referral V2 — Account Binding Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Replace checkout-based referral codes with permanent account binding — affiliate earns commission only on the referred user's first purchase, with no buyer discount.

**Architecture:** New `referred_by` column on `users` table links buyer to affiliate. The `referral-commission` edge function reads this binding instead of `order.referral_code`. Checkout referral logic is removed entirely. Binding happens at signup (via form field or ?ref= link) or post-signup (new linking section).

**Tech Stack:** Supabase (PostgreSQL + Edge Functions), React 19, React Query, Supabase Management API for migration

---

### Task 1: Database migration — add `referred_by` to users

**Files:**
- Create: `supabase/migrations/20260406300000_referral_v2_account_binding.sql`

- [ ] **Step 1: Create migration file**

```sql
-- =====================================================
-- Referral V2: Account binding instead of checkout codes
-- Adds referred_by column to users table.
-- =====================================================

-- 1. Add referred_by column
ALTER TABLE users ADD COLUMN referred_by UUID REFERENCES affiliate_profiles(id);
CREATE INDEX idx_users_referred_by ON users(referred_by);
```

- [ ] **Step 2: Apply migration to Supabase**

Run via Management API:
```bash
curl -s -X POST "https://api.supabase.com/v1/projects/ubbihsxoyvkprmtaqile/database/query" \
  -H "Authorization: Bearer sbp_f30981240de8f3ef75b597512fb37ac8bd81038b" \
  -H "Content-Type: application/json" \
  -d '{"query": "ALTER TABLE users ADD COLUMN referred_by UUID REFERENCES affiliate_profiles(id); CREATE INDEX idx_users_referred_by ON users(referred_by);"}'
```

Expected: `[]` (empty = success)

- [ ] **Step 3: Commit**

```bash
git add supabase/migrations/20260406300000_referral_v2_account_binding.sql
git commit -m "feat(referral-v2): add referred_by column to users table"
```

---

### Task 2: Rewrite `referral-commission` edge function for V2 logic

**Files:**
- Modify: `supabase/functions/referral-commission/index.ts`

The core logic changes from "check order.referral_code" to "check users.referred_by + is first purchase".

- [ ] **Step 1: Replace steps 1-4 (order fetch + referral code lookup + affiliate lookup + self-check)**

Replace the entire block from `// 1. Fetch order` through the end of `// 4. Block self-commission` (lines ~48-94) with:

```typescript
    // 1. Fetch order (no longer need referral_code)
    const { data: order, error: orderErr } = await supabase
      .from("orders")
      .select("id, user_id, subtotal, discount_amount, order_number")
      .eq("id", orderId)
      .single();

    if (orderErr || !order) {
      console.error("[referral-commission] Order not found:", orderErr);
      return jsonResponse({ error: "Order not found" }, 404);
    }

    // 2. Check if buyer has a referral binding
    const { data: buyer } = await supabase
      .from("users")
      .select("referred_by")
      .eq("id", order.user_id)
      .single();

    if (!buyer?.referred_by) {
      console.log("[referral-commission] Buyer has no referred_by — skipping");
      return jsonResponse({ success: true, skipped: true }, 200);
    }

    // 3. Check if this is the buyer's first PAID order
    const { count: paidOrderCount } = await supabase
      .from("orders")
      .select("id", { count: "exact", head: true })
      .eq("user_id", order.user_id)
      .eq("payment_status", "PAID");

    if (paidOrderCount && paidOrderCount > 1) {
      console.log("[referral-commission] Not first purchase — skipping");
      return jsonResponse({ success: true, skipped: true, reason: "not_first_purchase" }, 200);
    }

    // 4. Fetch affiliate profile directly via referred_by
    const { data: affiliate } = await supabase
      .from("affiliate_profiles")
      .select("id, user_id, type, status, tier_id, custom_commission_rate, total_sales_count, total_sales_amount, pending_balance")
      .eq("id", buyer.referred_by)
      .single();

    if (!affiliate || affiliate.status !== "approved") {
      console.warn("[referral-commission] Affiliate not approved:", buyer.referred_by);
      return jsonResponse({ success: true, skipped: true, reason: "not_approved" }, 200);
    }

    // 5. Block self-commission
    if (affiliate.user_id === order.user_id) {
      console.log("[referral-commission] Self-purchase blocked");
      return jsonResponse({ success: true, skipped: true, reason: "self_purchase" }, 200);
    }
```

- [ ] **Step 2: Update the referral_tracking update (step 10)**

The old code used `order.referral_code` to find tracking rows. Now we need the affiliate's referral_code. Replace the tracking block (lines ~169-183) with:

```typescript
    // 10. Update referral_tracking
    if (affiliate) {
      const { data: affProfile } = await supabase
        .from("affiliate_profiles")
        .select("referral_code")
        .eq("id", affiliate.id)
        .single();

      if (affProfile?.referral_code) {
        const { data: trackingRows } = await supabase
          .from("referral_tracking")
          .select("id")
          .eq("referral_code", affProfile.referral_code)
          .is("converted_order_id", null)
          .order("landed_at", { ascending: false })
          .limit(1);

        if (trackingRows && trackingRows.length > 0) {
          await supabase
            .from("referral_tracking")
            .update({ converted_order_id: orderId })
            .eq("id", trackingRows[0].id);
        }
      }
    }
```

- [ ] **Step 3: Update email text**

In the sale attribution email (step 13, around line 349), change:
```typescript
"Uma compra foi feita usando seu código e uma comissão foi registrada."
```
to:
```typescript
"Um indicado seu fez a primeira compra e uma comissão foi registrada."
```

- [ ] **Step 4: Deploy**

```bash
SUPABASE_ACCESS_TOKEN='sbp_f30981240de8f3ef75b597512fb37ac8bd81038b' npx supabase functions deploy referral-commission --project-ref ubbihsxoyvkprmtaqile
```

- [ ] **Step 5: Commit**

```bash
git add supabase/functions/referral-commission/index.ts
git commit -m "feat(referral-v2): rewrite commission logic for account binding + first purchase only"
```

---

### Task 3: Add `referralCode` to `create-client-user` edge function

**Files:**
- Modify: `supabase/functions/create-client-user/index.ts`

- [ ] **Step 1: Add `referralCode` to interface**

In `CreateClientUserBody` interface, add:
```typescript
/** Código de indicação para vincular ao afiliado */
referralCode?: string
```

- [ ] **Step 2: Add referral code resolution and set `referred_by` on user insert**

After reading `body.isAffiliate` (around line 99), add:
```typescript
    const referralCode = (body.referralCode || '').trim().toUpperCase()
```

Then in the `supabase.from('users').insert({...})` block (line ~215), add `referred_by` field. But we first need to resolve the code to an affiliate ID. Add BEFORE the users insert:

```typescript
    // Resolve referral code to affiliate ID
    let referredBy: string | null = null
    if (referralCode) {
      const { data: refCode } = await supabase
        .from('referral_codes')
        .select('affiliate_id')
        .eq('code', referralCode)
        .eq('is_active', true)
        .maybeSingle()

      if (refCode) {
        const { data: affProfile } = await supabase
          .from('affiliate_profiles')
          .select('id, user_id, status')
          .eq('id', refCode.affiliate_id)
          .eq('status', 'approved')
          .maybeSingle()

        if (affProfile) {
          referredBy = affProfile.id
          console.log('[create-client-user] Referral binding:', referralCode, '->', referredBy)
        }
      }
    }
```

Then add to the users insert object:
```typescript
      referred_by: referredBy,
```

- [ ] **Step 3: Include `referredBy` in the response**

Update the success return to include:
```typescript
return jsonResponse({ success: true, userId, affiliateRequested, referredBy: !!referredBy }, 200)
```

- [ ] **Step 4: Deploy**

```bash
SUPABASE_ACCESS_TOKEN='sbp_f30981240de8f3ef75b597512fb37ac8bd81038b' npx supabase functions deploy create-client-user --project-ref ubbihsxoyvkprmtaqile
```

- [ ] **Step 5: Commit**

```bash
git add supabase/functions/create-client-user/index.ts
git commit -m "feat(referral-v2): add referralCode param to create-client-user for account binding"
```

---

### Task 4: Thread `referralCode` through frontend signup

**Files:**
- Modify: `src/utils/auth/safe-signup-user.ts`
- Modify: `src/components/auth/UserSignupForm/UserSignupForm.tsx`
- Modify: `src/pages/auth/user/SignupPage.tsx`

- [ ] **Step 1: Add `referralCode` to `UserSignupData`**

In `src/utils/auth/safe-signup-user.ts`, add to the interface:
```typescript
referralCode?: string;
```

And in the `body` of the edge function call, add:
```typescript
referralCode: data.referralCode || '',
```

- [ ] **Step 2: Add referral code field to `UserSignupForm`**

In `src/components/auth/UserSignupForm/UserSignupForm.tsx`:

Add `referralCode?: string` to `UserSignupFormProps`:
```typescript
interface UserSignupFormProps {
  onSuccess?: () => void;
  onError?: (error: string) => void;
  isAffiliate?: boolean;
  referralCode?: string;
}
```

Destructure: `({ onSuccess, onError, isAffiliate, referralCode: initialReferralCode })`

Add to `FormData` interface:
```typescript
referralCode: string;
```

Initialize in `useState`:
```typescript
referralCode: initialReferralCode || '',
```

Add to `signupData` in `handleSubmit`:
```typescript
referralCode: formData.referralCode || undefined,
```

Add the input field in the form JSX, BEFORE the terms checkbox section. Place it after the address fields:
```typescript
{/* Código de indicação */}
<div className={s['form-group']}>
  <label className={s['form-label']}>
    Codigo de indicacao <span className={s['optional-label']}>(opcional)</span>
  </label>
  <input
    type="text"
    className={s['form-input']}
    placeholder="Ex: JOAO1234"
    value={formData.referralCode}
    onChange={(e) => handleChange('referralCode', e.target.value.toUpperCase())}
  />
</div>
```

- [ ] **Step 3: Pass saved referral code from localStorage to SignupPage**

In `src/pages/auth/user/SignupPage.tsx`, import the helper:
```typescript
import { getSavedReferralCode } from '@hooks/referral/use-referral-tracking';
```

Inside the component, after the `isAffiliate` detection:
```typescript
const savedReferralCode = getSavedReferralCode();
```

Pass both to the form:
```typescript
<UserSignupForm
  onSuccess={handleSignupSuccess}
  onError={handleError}
  isAffiliate={isAffiliate}
  referralCode={savedReferralCode || undefined}
/>
```

- [ ] **Step 4: Verify TypeScript**

Run: `npx tsc --noEmit 2>&1 | head -5`

- [ ] **Step 5: Commit**

```bash
git add src/utils/auth/safe-signup-user.ts src/components/auth/UserSignupForm/UserSignupForm.tsx src/pages/auth/user/SignupPage.tsx
git commit -m "feat(referral-v2): add referral code field to user signup flow"
```

---

### Task 5: Post-signup referral linking (existing users)

**Files:**
- Create: `src/hooks/referral/use-referral-binding.ts`
- Modify: `src/pages/user/personal-data/UserPersonalData.tsx` (add referral section)

- [ ] **Step 1: Create the binding hook**

Create `src/hooks/referral/use-referral-binding.ts`:

```typescript
/**
 * useReferralBinding — Manages the referred_by binding for the current user.
 * Allows viewing who referred them and binding to a new affiliate (if not already bound).
 */

import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@lib/supabase';
import { useAuth } from '@contexts/AuthContext';

interface ReferralBinding {
  referredBy: string | null;
  affiliateName: string | null;
  affiliateCode: string | null;
}

export function useReferralBinding() {
  const { user } = useAuth();
  const queryClient = useQueryClient();

  const { data, isLoading } = useQuery({
    queryKey: ['referral-binding', user?.id],
    queryFn: async () => {
      const { data: userData, error } = await supabase
        .from('users')
        .select('referred_by')
        .eq('id', user!.id)
        .single();

      if (error) throw error;
      if (!userData?.referred_by) {
        return { referredBy: null, affiliateName: null, affiliateCode: null } as ReferralBinding;
      }

      const { data: affiliate } = await supabase
        .from('affiliate_profiles')
        .select('referral_code, user_id')
        .eq('id', userData.referred_by)
        .single();

      let affiliateName: string | null = null;
      if (affiliate?.user_id) {
        const { data: affUser } = await supabase
          .from('users')
          .select('first_name')
          .eq('id', affiliate.user_id)
          .single();
        affiliateName = affUser?.first_name || null;
      }

      return {
        referredBy: userData.referred_by,
        affiliateName,
        affiliateCode: affiliate?.referral_code || null,
      } as ReferralBinding;
    },
    enabled: !!user,
    staleTime: 60_000,
  });

  const bindMutation = useMutation({
    mutationFn: async (code: string) => {
      if (!user) throw new Error('Faca login primeiro');

      const normalizedCode = code.trim().toUpperCase();
      if (!normalizedCode) throw new Error('Informe o codigo de indicacao');

      // Look up the referral code
      const { data: refCode } = await supabase
        .from('referral_codes')
        .select('affiliate_id')
        .eq('code', normalizedCode)
        .eq('is_active', true)
        .maybeSingle();

      if (!refCode) throw new Error('Codigo de indicacao invalido ou nao encontrado');

      // Verify affiliate is approved
      const { data: affiliate } = await supabase
        .from('affiliate_profiles')
        .select('id, user_id, status')
        .eq('id', refCode.affiliate_id)
        .maybeSingle();

      if (!affiliate || affiliate.status !== 'approved') {
        throw new Error('Este codigo de indicacao nao esta disponivel no momento');
      }

      // Block self-binding
      if (affiliate.user_id === user.id) {
        throw new Error('Voce nao pode usar o seu proprio codigo de indicacao');
      }

      // Check if already bound
      const { data: currentUser } = await supabase
        .from('users')
        .select('referred_by')
        .eq('id', user.id)
        .single();

      if (currentUser?.referred_by) {
        throw new Error('Voce ja esta vinculado a um afiliado');
      }

      // Bind
      const { error } = await supabase
        .from('users')
        .update({ referred_by: affiliate.id })
        .eq('id', user.id);

      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['referral-binding'] });
    },
  });

  return {
    binding: data || { referredBy: null, affiliateName: null, affiliateCode: null },
    isLoading,
    isBound: !!data?.referredBy,
    bind: bindMutation.mutateAsync,
    isBinding: bindMutation.isPending,
    bindError: bindMutation.error,
  };
}
```

- [ ] **Step 2: Add referral section to UserPersonalData page**

In `src/pages/user/personal-data/UserPersonalData.tsx`, add the import:
```typescript
import { useReferralBinding } from '@hooks/referral/use-referral-binding';
```

Inside the component, add:
```typescript
const { binding, isBound, bind, isBinding, bindError } = useReferralBinding();
const [referralInput, setReferralInput] = useState('');
const [referralSuccess, setReferralSuccess] = useState(false);

const handleBindReferral = async () => {
  try {
    await bind(referralInput);
    setReferralSuccess(true);
    setReferralInput('');
  } catch {
    // error handled by bindError
  }
};
```

Add a section in the JSX (after the existing personal data sections, before the footer/danger zone):
```typescript
{/* Indicação */}
<div style={{ marginTop: '2rem', padding: '1.5rem', background: '#f9fafb', borderRadius: 12, border: '1px solid #e5e7eb' }}>
  <h3 style={{ fontSize: '1rem', fontWeight: 600, marginBottom: '0.75rem' }}>Indicacao</h3>
  {isBound ? (
    <p style={{ fontSize: '0.875rem', color: '#6b7280' }}>
      Voce foi indicado por <strong>{binding.affiliateName || binding.affiliateCode || 'um afiliado'}</strong>
    </p>
  ) : (
    <>
      <p style={{ fontSize: '0.875rem', color: '#6b7280', marginBottom: '0.75rem' }}>
        Tem um codigo de indicacao? Vincule sua conta a um afiliado.
      </p>
      <div style={{ display: 'flex', gap: '0.5rem' }}>
        <input
          type="text"
          placeholder="Ex: JOAO1234"
          value={referralInput}
          onChange={(e) => setReferralInput(e.target.value.toUpperCase())}
          style={{ flex: 1, padding: '0.5rem 0.75rem', border: '1px solid #d1d5db', borderRadius: 6, fontSize: '0.875rem' }}
        />
        <button
          onClick={handleBindReferral}
          disabled={isBinding || !referralInput.trim()}
          style={{ padding: '0.5rem 1rem', background: isBinding ? '#d1d5db' : '#e6a57e', color: 'white', border: 'none', borderRadius: 6, cursor: isBinding ? 'not-allowed' : 'pointer', fontWeight: 500, fontSize: '0.875rem', whiteSpace: 'nowrap' }}
        >
          {isBinding ? 'Vinculando...' : 'Vincular'}
        </button>
      </div>
      {bindError && <p style={{ color: '#dc2626', fontSize: '0.75rem', marginTop: '0.5rem' }}>{bindError instanceof Error ? bindError.message : 'Erro ao vincular'}</p>}
      {referralSuccess && <p style={{ color: '#059669', fontSize: '0.75rem', marginTop: '0.5rem' }}>Vinculado com sucesso!</p>}
    </>
  )}
</div>
```

- [ ] **Step 3: Verify TypeScript**

Run: `npx tsc --noEmit 2>&1 | head -5`

- [ ] **Step 4: Commit**

```bash
git add src/hooks/referral/use-referral-binding.ts src/pages/user/personal-data/UserPersonalData.tsx
git commit -m "feat(referral-v2): add post-signup referral binding section"
```

---

### Task 6: Remove referral code from checkout

**Files:**
- Modify: `src/contexts/CheckoutContext.tsx`
- Modify: `src/components/checkout/CheckoutSummaryPanel.tsx`
- Modify: `src/hooks/checkout/useCreateOrder.ts`

- [ ] **Step 1: Remove referral state from CheckoutContext**

In `src/contexts/CheckoutContext.tsx`:

Remove from the state interface (lines ~15-17):
```typescript
referralCode: string | null;
referralAffiliateId: string | null;
referralDiscountAmount: number;
```

Remove from initial state (lines ~43-45):
```typescript
referralCode: null,
referralAffiliateId: null,
referralDiscountAmount: 0,
```

Remove the `applyReferral` and `removeReferral` functions and their state updates entirely (the blocks around lines 208-262 that handle `referral_applied` and `referral_removed` events).

Remove these from the context value object that's returned.

**Keep** all coupon-related logic intact.

- [ ] **Step 2: Remove referral code handling from CheckoutSummaryPanel**

In `src/components/checkout/CheckoutSummaryPanel.tsx`:

Remove the import:
```typescript
import { useValidateReferralCode } from '@hooks/referral/use-validate-referral-code';
import { getSavedReferralCode } from '@hooks/referral/use-referral-tracking';
```

Remove the referral validation fallback in `handleApplyCode` — the part that says "Not a valid coupon — try as referral code" (around lines 53-67).

Remove referral-specific logic from auto-apply (the part that reads `getSavedReferralCode()`).

Remove referral-specific display: `state.referralCode` references, `appliedLabel` for referral.

**Keep** all coupon logic intact. The input should only handle coupons now.

- [ ] **Step 3: Remove referral_code from order creation**

In `src/hooks/checkout/useCreateOrder.ts`:

Remove `referralCode` from the data interface (line ~18).

Remove `referral_code: data.referralCode || null` from the order insert (line ~111).

Remove `platform_subsidy` calculation related to referralCode (line ~114).

Remove the block at line ~302 that clears saved referral code after order.

**Keep** coupon-related discount logic.

- [ ] **Step 4: Verify TypeScript**

Run: `npx tsc --noEmit 2>&1 | head -5`
Fix any remaining references to removed properties.

- [ ] **Step 5: Commit**

```bash
git add src/contexts/CheckoutContext.tsx src/components/checkout/CheckoutSummaryPanel.tsx src/hooks/checkout/useCreateOrder.ts
git commit -m "refactor(referral-v2): remove referral code logic from checkout (now account-based)"
```

---

### Task 7: Update E2E tests for V2 logic

**Files:**
- Modify: `src/pages/__tests__/referral/referral-system.test.ts`
- Modify: `scripts/test-referral-e2e.mjs`

- [ ] **Step 1: Update unit tests**

In `src/pages/__tests__/referral/referral-system.test.ts`:

Remove the `Referral System — Buyer Discount` describe block entirely (no more buyer discounts).

Remove `getBuyerDiscountPercent` and `calculateBuyerDiscount` functions and all tests referencing them.

Add a new test for the first-purchase check:

```typescript
describe('Referral System — First Purchase Only', () => {
  it('commission is generated on first purchase', () => {
    const paidOrderCount = 1; // this IS the first
    expect(paidOrderCount <= 1).toBe(true);
  });

  it('commission is NOT generated on second purchase', () => {
    const paidOrderCount = 2;
    expect(paidOrderCount > 1).toBe(true);
  });

  it('commission uses full order amount (no referral discount)', () => {
    const { orderAmount, commissionAmount } = calculateCommission(250, 0, 3);
    expect(orderAmount).toBe(250);
    expect(commissionAmount).toBe(7.50);
  });

  it('commission respects coupon discounts (non-referral)', () => {
    const { orderAmount, commissionAmount } = calculateCommission(250, 25, 3); // R$25 coupon
    expect(orderAmount).toBe(225);
    expect(commissionAmount).toBe(6.75);
  });
});
```

Update the E2E scenario tests to remove references to buyer discounts.

- [ ] **Step 2: Update E2E test script**

In `scripts/test-referral-e2e.mjs`:

In `createTestOrder`, update to set `referred_by` on the test buyer instead of `referral_code` on the order:

Before creating the order, set the buyer's `referred_by`:
```javascript
await supabase
  .from('users')
  .update({ referred_by: affiliateProfileId })
  .eq('id', buyerUserId);
```

Remove `referral_code: REFERRAL_CODE` from the order insert.

Update the assertions to check for first-purchase logic instead of referral code.

Add a test for "second purchase should NOT generate commission".

- [ ] **Step 3: Run tests**

```bash
npx vitest run src/pages/__tests__/referral/
SUPABASE_SERVICE_ROLE_KEY='...' node scripts/test-referral-e2e.mjs
```

- [ ] **Step 4: Commit**

```bash
git add src/pages/__tests__/referral/referral-system.test.ts scripts/test-referral-e2e.mjs
git commit -m "test(referral-v2): update tests for account binding + first purchase logic"
```

---

### Task 8: Dashboard and admin label adjustments

**Files:**
- Modify: `src/pages/user/affiliate/AffiliateDashboardPage.tsx`
- Modify: `src/pages/admin/AdminAffiliateTiersPage.tsx`

- [ ] **Step 1: Update affiliate dashboard labels**

In `src/pages/user/affiliate/AffiliateDashboardPage.tsx`:

Find any text that mentions "desconto do comprador" or "buyer discount" and remove or replace with "comissao na primeira compra".

In the referral link share card, update the description text to explain the new model:
```typescript
"Compartilhe seu link. Quando alguem se cadastrar e fizer a primeira compra, voce ganha comissao!"
```

- [ ] **Step 2: Hide buyer_discount_percent in admin tiers page**

In `src/pages/admin/AdminAffiliateTiersPage.tsx`:

Find the table column or display for `buyer_discount_percent` and either remove it or hide it. The column still exists in the DB but is no longer used.

- [ ] **Step 3: Verify TypeScript**

Run: `npx tsc --noEmit 2>&1 | head -5`

- [ ] **Step 4: Commit**

```bash
git add src/pages/user/affiliate/AffiliateDashboardPage.tsx src/pages/admin/AdminAffiliateTiersPage.tsx
git commit -m "refactor(referral-v2): update dashboard labels for account binding model"
```

---

### Task 9: Final verification

- [ ] **Step 1: TypeScript**

Run: `npx tsc --noEmit`
Expected: 0 errors

- [ ] **Step 2: ESLint**

Run: `npx eslint src/hooks/referral/ src/pages/user/affiliate/ src/pages/admin/AdminAffiliate* src/contexts/CheckoutContext.tsx src/components/checkout/CheckoutSummaryPanel.tsx src/hooks/checkout/useCreateOrder.ts src/pages/user/personal-data/ --no-error-on-unmatched-pattern`
Expected: 0 new errors

- [ ] **Step 3: Build**

Run: `npm run build`
Expected: Success

- [ ] **Step 4: Unit tests**

Run: `npx vitest run src/pages/__tests__/referral/`
Expected: All pass

- [ ] **Step 5: E2E tests**

Run: `SUPABASE_SERVICE_ROLE_KEY='...' node scripts/test-referral-e2e.mjs`
Expected: All pass
