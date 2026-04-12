# Referral v3 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Separate the referral system into two exclusive programs: Affiliates (cashback) and Client Referrals (milestone coupons), with auto-generated codes for all clients.

**Architecture:** Database migration changes FK `referred_by` from `affiliate_profiles(id)` to `users(id)`, adds `referral_code` and `referral_count` to `users`. Edge function `referral-commission` splits into affiliate (cashback) vs client (milestone) flows. New page `/minha-conta/indicacoes` for all clients. Cleanup of orphaned v1/v2 code.

**Tech Stack:** Supabase (PostgreSQL + Edge Functions), React 19, TypeScript, Tailwind, React Query

---

## File Structure

### New files:
- `supabase/migrations/20260407300000_referral_v3_redesign.sql` — Schema changes
- `src/hooks/referral/use-user-referral.ts` — Client referral hook (code, count, milestones, coupons)
- `src/pages/user/referrals/UserReferralPage.tsx` — Client referral dashboard

### Modified files:
- `supabase/functions/create-client-user/index.ts` — Generate `referral_code` on signup
- `supabase/functions/referral-commission/index.ts` — Split affiliate vs client logic
- `src/hooks/referral/use-referral-binding.ts` — Lookup by `users.referral_code`
- `src/hooks/referral/use-referral-tracking.ts` — Lookup by `users.referral_code`
- `src/app/routes/user.routes.tsx` — New route for UserReferralPage
- `src/pages/admin/AdminAffiliateTiersPage.tsx` — Remove `buyer_discount_percent` column
- `src/hooks/admin/use-admin-affiliates.ts` — Remove referrer type, conditional referral_codes creation

### Delete files:
- `src/hooks/referral/use-validate-referral-code.ts` — Orphaned, not used in v2
- `src/hooks/referral/use-referral-progress.ts` — Replaced by `use-user-referral.ts`
- `src/pages/user/referrals/ReferralProgressPage.tsx` — Replaced by `UserReferralPage.tsx`

---

### Task 1: Database Migration

**Files:**
- Create: `supabase/migrations/20260407300000_referral_v3_redesign.sql`

- [ ] **Step 1: Write the migration**

```sql
-- =====================================================
-- Referral v3: Two exclusive programs
-- Affiliates (cashback) + Client Referrals (milestones)
-- =====================================================

-- 1. Add referral_code and referral_count to users
ALTER TABLE users ADD COLUMN IF NOT EXISTS referral_code VARCHAR(20) UNIQUE;
ALTER TABLE users ADD COLUMN IF NOT EXISTS referral_count INTEGER NOT NULL DEFAULT 0;

-- 2. Change referred_by FK: affiliate_profiles(id) → users(id)
-- First, migrate existing data: convert affiliate_profiles.id to user_id
UPDATE users u
SET referred_by = ap.user_id
FROM affiliate_profiles ap
WHERE u.referred_by = ap.id::text::uuid
  AND u.referred_by IS NOT NULL;

ALTER TABLE users DROP CONSTRAINT IF EXISTS users_referred_by_fkey;
ALTER TABLE users ADD CONSTRAINT users_referred_by_fkey
  FOREIGN KEY (referred_by) REFERENCES users(id);

-- 3. Create user_milestone_rewards (replaces referral_milestone_rewards for clients)
CREATE TABLE IF NOT EXISTS user_milestone_rewards (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES users(id),
  milestone_id UUID NOT NULL REFERENCES referral_milestones(id),
  coupon_id UUID NOT NULL REFERENCES coupons(id),
  created_at TIMESTAMPTZ DEFAULT now(),
  UNIQUE (user_id, milestone_id)
);

ALTER TABLE user_milestone_rewards ENABLE ROW LEVEL SECURITY;

CREATE POLICY "user_milestone_rewards_select_own"
  ON user_milestone_rewards FOR SELECT
  TO authenticated
  USING ((select auth.uid()) = user_id);

CREATE POLICY "user_milestone_rewards_insert_service"
  ON user_milestone_rewards FOR INSERT
  TO service_role
  WITH CHECK (true);

-- 4. Update milestones: change 3→1 as first threshold
UPDATE referral_milestones SET required_referrals = 1 WHERE required_referrals = 3;

-- 5. Remove buyer_discount_percent from affiliate_tiers
ALTER TABLE affiliate_tiers DROP COLUMN IF EXISTS buyer_discount_percent;

-- 6. Generate referral_code for existing clients who don't have one
-- Uses first 4 chars of first_name + 4 random digits
DO $$
DECLARE
  r RECORD;
  prefix TEXT;
  code TEXT;
  attempts INT;
BEGIN
  FOR r IN
    SELECT id, first_name FROM users
    WHERE referral_code IS NULL AND user_type = 'CLIENT'
  LOOP
    prefix := UPPER(LEFT(COALESCE(
      regexp_replace(r.first_name, '[^A-Za-z]', '', 'g'),
      'USER'
    ), 4));
    prefix := RPAD(prefix, 4, 'X');

    attempts := 0;
    LOOP
      code := prefix || LPAD(FLOOR(RANDOM() * 10000)::TEXT, 4, '0');
      EXIT WHEN NOT EXISTS (SELECT 1 FROM users WHERE referral_code = code);
      attempts := attempts + 1;
      EXIT WHEN attempts > 20;
    END LOOP;

    UPDATE users SET referral_code = code WHERE id = r.id;
  END LOOP;
END $$;

-- 7. Backfill referral_count for existing referrers
-- Count orders with payment_status='PAID' where buyer.referred_by = referrer.id
UPDATE users AS referrer
SET referral_count = sub.cnt
FROM (
  SELECT buyer.referred_by AS referrer_id, COUNT(DISTINCT buyer.id) AS cnt
  FROM users buyer
  JOIN orders o ON o.user_id = buyer.id
  WHERE buyer.referred_by IS NOT NULL
    AND o.payment_status = 'PAID'
    AND NOT EXISTS (
      SELECT 1 FROM affiliate_profiles ap
      WHERE ap.user_id = buyer.referred_by AND ap.status = 'approved'
    )
  GROUP BY buyer.referred_by
) sub
WHERE referrer.id = sub.referrer_id;

-- 8. Security: referral_count and referral_code not user-editable
-- (handled by existing RLS policies on users table; users can only update specific columns)

-- 9. Index for referral lookups
CREATE INDEX IF NOT EXISTS idx_users_referral_code ON users(referral_code) WHERE referral_code IS NOT NULL;
```

- [ ] **Step 2: Review migration for safety**

Run: `cat supabase/migrations/20260407300000_referral_v3_redesign.sql | head -80`
Check: No destructive operations without IF EXISTS guards.

- [ ] **Step 3: Commit**

```bash
git add supabase/migrations/20260407300000_referral_v3_redesign.sql
git commit -m "feat(referral-v3): database migration for two-program model"
```

---

### Task 2: Generate referral_code on Client Signup

**Files:**
- Modify: `supabase/functions/create-client-user/index.ts`

- [ ] **Step 1: Add referral code generation after user INSERT**

In `create-client-user/index.ts`, after the successful `public.users` INSERT (line 271 `usersInserted = true`), add code generation:

```typescript
    // Generate referral_code for the new client
    const codePrefix = (firstName || 'USER')
      .toUpperCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[^A-Z0-9]/g, '')
      .slice(0, 4)
      .padEnd(4, 'X');

    let referralCode = '';
    for (let attempt = 0; attempt < 10; attempt++) {
      const digits = Math.floor(1000 + Math.random() * 9000).toString();
      const candidate = `${codePrefix}${digits}`;
      const { count } = await supabase
        .from('users')
        .select('id', { count: 'exact', head: true })
        .eq('referral_code', candidate);
      if (count === 0) {
        referralCode = candidate;
        break;
      }
    }
    if (!referralCode) {
      referralCode = `${codePrefix}${Date.now().toString().slice(-4)}`;
    }

    await supabase
      .from('users')
      .update({ referral_code: referralCode })
      .eq('id', userId);
```

- [ ] **Step 2: Update referral binding logic in create-client-user**

The existing `referralCode` parameter (line 141) currently looks up `referral_codes` table and `affiliate_profiles`. Change to lookup `users.referral_code` first (client referral), then fall back to `affiliate_profiles.referral_code` (affiliate):

Replace lines 220-242 with:

```typescript
    if (referralCode) {
      // 1. Try client referral: lookup users.referral_code
      const { data: referrerUser } = await supabase
        .from('users')
        .select('id')
        .eq('referral_code', referralCode)
        .single();

      if (referrerUser && referrerUser.id !== userId) {
        referredBy = referrerUser.id;
        console.log('[create-client-user] Client referral binding:', referralCode, '->', referredBy);
      } else {
        // 2. Fallback: affiliate referral code
        const { data: affProfile } = await supabase
          .from('affiliate_profiles')
          .select('user_id, status')
          .eq('referral_code', referralCode)
          .eq('status', 'approved')
          .maybeSingle();

        if (affProfile && affProfile.user_id !== userId) {
          referredBy = affProfile.user_id;
          console.log('[create-client-user] Affiliate referral binding:', referralCode, '->', referredBy);
        }
      }
    }
```

Note: `referredBy` now stores `users.id` (not `affiliate_profiles.id`) matching the new FK.

- [ ] **Step 3: Commit**

```bash
git add supabase/functions/create-client-user/index.ts
git commit -m "feat(referral-v3): generate referral_code on signup, dual lookup binding"
```

---

### Task 3: Refactor referral-commission Edge Function

**Files:**
- Modify: `supabase/functions/referral-commission/index.ts`

- [ ] **Step 1: Update referrer lookup to use users table**

The function currently looks up `affiliate_profiles` by `referred_by`. Now `referred_by` references `users.id`. Change the logic at the top of the handler (after finding the order and buyer) to:

```typescript
    // Determine referrer type: affiliate or client
    const referrerId = buyer.referred_by;

    // Check if referrer is an approved affiliate
    const { data: affiliate } = await supabase
      .from('affiliate_profiles')
      .select('id, user_id, type, status, tier_id, custom_commission_rate, custom_discount_rate')
      .eq('user_id', referrerId)
      .eq('status', 'approved')
      .maybeSingle();

    if (affiliate) {
      // AFFILIATE PATH: generate commission (existing logic)
      // ... keep existing commission logic but use affiliate.user_id ...
    } else {
      // CLIENT REFERRAL PATH: increment count and check milestones
      await handleClientReferral(supabase, referrerId, order, buyer);
    }
```

- [ ] **Step 2: Extract client referral handler**

Add new function at the bottom of the file:

```typescript
async function handleClientReferral(
  supabase: SupabaseClient,
  referrerId: string,
  order: { id: string; subtotal: number },
  buyer: { id: string }
) {
  // 1. Increment referral_count
  const { data: referrer } = await supabase
    .from('users')
    .select('id, referral_count, first_name')
    .eq('id', referrerId)
    .single();

  if (!referrer) return;

  const newCount = (referrer.referral_count || 0) + 1;

  await supabase
    .from('users')
    .update({ referral_count: newCount })
    .eq('id', referrerId);

  console.log(`[referral-commission] Client referral: ${referrerId} now has ${newCount} referrals`);

  // 2. Check milestones
  const { data: milestones } = await supabase
    .from('referral_milestones')
    .select('id, required_referrals, reward_discount_percent')
    .lte('required_referrals', newCount)
    .order('required_referrals', { ascending: false });

  if (!milestones?.length) return;

  for (const milestone of milestones) {
    // Check if already rewarded
    const { count } = await supabase
      .from('user_milestone_rewards')
      .select('id', { count: 'exact', head: true })
      .eq('user_id', referrerId)
      .eq('milestone_id', milestone.id);

    if (count && count > 0) continue;

    // Generate coupon
    const prefix = (referrer.first_name || 'USER')
      .toUpperCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[^A-Z0-9]/g, '')
      .slice(0, 4)
      .padEnd(4, 'X');

    const digits = Math.floor(1000 + Math.random() * 9000).toString();
    const couponCode = `MILE-${prefix}${digits}`;
    const validUntil = new Date(Date.now() + 90 * 24 * 60 * 60 * 1000).toISOString();

    const { data: coupon, error: couponErr } = await supabase
      .from('coupons')
      .insert({
        code: couponCode,
        discount_type: 'percentage',
        discount_value: milestone.reward_discount_percent,
        max_uses: 1,
        max_uses_per_user: 1,
        current_uses: 0,
        subsidy_type: 'platform',
        is_active: true,
        is_public: false,
        valid_until: validUntil,
        applicable_to: 'all',
      })
      .select('id')
      .single();

    if (couponErr || !coupon) {
      console.error('[referral-commission] Failed to create milestone coupon:', couponErr);
      continue;
    }

    await supabase
      .from('user_milestone_rewards')
      .insert({
        user_id: referrerId,
        milestone_id: milestone.id,
        coupon_id: coupon.id,
      });

    console.log(`[referral-commission] Milestone reward: ${referrerId} earned ${milestone.reward_discount_percent}% coupon (${couponCode})`);

    // Send email notification
    try {
      const { data: referrerData } = await supabase
        .from('users')
        .select('email, first_name')
        .eq('id', referrerId)
        .single();

      if (referrerData?.email) {
        await supabase.functions.invoke('send-email', {
          body: {
            to: referrerData.email,
            subject: `Parabens! Voce ganhou ${milestone.reward_discount_percent}% de desconto!`,
            html: `<p>Ola, ${referrerData.first_name || 'Cliente'}!</p><p>Voce atingiu ${milestone.required_referrals} indicacao(oes) e ganhou um cupom de <strong>${milestone.reward_discount_percent}% de desconto</strong>!</p><p>Seu cupom: <strong>${couponCode}</strong></p><p>Valido por 90 dias.</p>`,
            text: `Ola, ${referrerData.first_name || 'Cliente'}! Voce ganhou ${milestone.reward_discount_percent}% de desconto. Cupom: ${couponCode}. Valido por 90 dias.`,
          },
        });
      }
    } catch (e) {
      console.error('[referral-commission] Email error (non-blocking):', e);
    }

    // Don't break — award ALL reached milestones, not just highest
  }
}
```

- [ ] **Step 3: Remove old milestone logic from affiliate path**

Delete the milestone checking block (lines ~233-340 of the original file) from the affiliate commission path. Milestones are now only for client referrals.

- [ ] **Step 4: Commit**

```bash
git add supabase/functions/referral-commission/index.ts
git commit -m "feat(referral-v3): split commission into affiliate cashback vs client milestones"
```

---

### Task 4: Client Referral Hook

**Files:**
- Create: `src/hooks/referral/use-user-referral.ts`

- [ ] **Step 1: Create the hook**

```typescript
/**
 * useUserReferral — Hook for the client referral program.
 * Returns referral code, count, milestone progress, and earned coupons.
 * Only active for clients who are NOT approved affiliates.
 */
import { useQuery } from '@tanstack/react-query';
import { supabase } from '@lib/supabase';
import { useAuthSupabase } from '@hooks/auth/use-auth-supabase';

export interface MilestoneProgress {
  id: string;
  required_referrals: number;
  reward_discount_percent: number;
  reached: boolean;
  coupon_code: string | null;
  coupon_valid_until: string | null;
  coupon_used: boolean;
}

export interface UserReferralData {
  referralCode: string | null;
  referralCount: number;
  isAffiliate: boolean;
  milestones: MilestoneProgress[];
}

export function useUserReferral() {
  const { user } = useAuthSupabase();

  return useQuery<UserReferralData>({
    queryKey: ['user-referral', user?.id],
    enabled: !!user?.id,
    staleTime: 30_000,
    queryFn: async () => {
      // 1. Fetch user's referral_code and referral_count
      const { data: userData, error: userErr } = await supabase
        .from('users')
        .select('referral_code, referral_count')
        .eq('id', user!.id)
        .single();

      if (userErr || !userData) throw new Error('Erro ao carregar dados de indicacao');

      // 2. Check if user is an approved affiliate (exclusive programs)
      const { data: affiliate } = await supabase
        .from('affiliate_profiles')
        .select('id, status')
        .eq('user_id', user!.id)
        .eq('status', 'approved')
        .maybeSingle();

      const isAffiliate = !!affiliate;

      // 3. Fetch milestones
      const { data: allMilestones } = await supabase
        .from('referral_milestones')
        .select('id, required_referrals, reward_discount_percent')
        .order('sort_order', { ascending: true });

      // 4. Fetch earned rewards with coupon info
      const { data: rewards } = await supabase
        .from('user_milestone_rewards')
        .select('milestone_id, coupon_id, coupons(code, valid_until, current_uses, max_uses)')
        .eq('user_id', user!.id);

      const rewardMap = new Map(
        (rewards || []).map((r: any) => [r.milestone_id, r])
      );

      const milestones: MilestoneProgress[] = (allMilestones || []).map((m: any) => {
        const reward = rewardMap.get(m.id);
        const coupon = reward?.coupons;
        return {
          id: m.id,
          required_referrals: m.required_referrals,
          reward_discount_percent: m.reward_discount_percent,
          reached: (userData.referral_count || 0) >= m.required_referrals,
          coupon_code: coupon?.code ?? null,
          coupon_valid_until: coupon?.valid_until ?? null,
          coupon_used: coupon ? coupon.current_uses >= coupon.max_uses : false,
        };
      });

      return {
        referralCode: userData.referral_code,
        referralCount: userData.referral_count || 0,
        isAffiliate,
        milestones,
      };
    },
  });
}
```

- [ ] **Step 2: Commit**

```bash
git add src/hooks/referral/use-user-referral.ts
git commit -m "feat(referral-v3): add useUserReferral hook for client milestone program"
```

---

### Task 5: Client Referral Page

**Files:**
- Create: `src/pages/user/referrals/UserReferralPage.tsx`
- Modify: `src/app/routes/user.routes.tsx`

- [ ] **Step 1: Create UserReferralPage**

```typescript
import React, { useState } from 'react';
import { Helmet } from 'react-helmet-async';
import { Link } from 'react-router-dom';
import { useUserReferral } from '@hooks/referral/use-user-referral';
import { ROUTES } from '@constants/routes';

const APP_URL = 'https://www.modifybr.com.br';

export const UserReferralPage: React.FC = () => {
  const { data, isLoading, error } = useUserReferral();
  const [copied, setCopied] = useState(false);

  if (isLoading) {
    return <div className="flex justify-center py-16"><span className="text-gray-400">Carregando...</span></div>;
  }

  if (error) {
    return <div className="mx-auto max-w-2xl px-4 py-8"><p className="text-red-600">Erro ao carregar dados de indicacao.</p></div>;
  }

  // Exclusive: if user is an approved affiliate, show redirect
  if (data?.isAffiliate) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-16 text-center">
        <Helmet><title>Indicacoes | Modify</title></Helmet>
        <h1 className="text-xl font-semibold text-gray-900 mb-4">Voce participa do Programa de Afiliados</h1>
        <p className="text-gray-600 mb-6">Como afiliado aprovado, suas comissoes sao gerenciadas no dashboard de afiliado.</p>
        <Link to={ROUTES.USER_AFFILIATE_DASHBOARD} className="inline-block rounded-lg bg-[#e6a57e] px-6 py-3 text-sm font-medium text-white hover:bg-[#d4946d] transition-colors">
          Ir para Dashboard de Afiliado
        </Link>
      </div>
    );
  }

  const referralLink = data?.referralCode ? `${APP_URL}?ref=${data.referralCode}` : '';

  const handleCopy = async () => {
    if (!referralLink) return;
    try {
      await navigator.clipboard.writeText(referralLink);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Fallback
      const ta = document.createElement('textarea');
      ta.value = referralLink;
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      document.body.removeChild(ta);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  };

  return (
    <div className="mx-auto max-w-2xl px-4 py-8">
      <Helmet><title>Indicacoes | Modify</title></Helmet>

      <h1 className="text-2xl font-bold text-gray-900 mb-2">Indique e Ganhe</h1>
      <p className="text-gray-600 mb-8">Compartilhe seu link com amigos. Quando eles fizerem a primeira compra, voce ganha cupons de desconto!</p>

      {/* Share card */}
      <div className="rounded-xl border border-gray-200 bg-white p-6 mb-6 shadow-sm">
        <h2 className="text-sm font-semibold text-gray-700 mb-3">Seu link de indicacao</h2>
        <div className="flex items-center gap-3">
          <div className="flex-1 rounded-lg bg-gray-50 border border-gray-200 px-4 py-3 text-sm text-gray-700 font-mono truncate">
            {referralLink || 'Gerando...'}
          </div>
          <button
            onClick={handleCopy}
            className="shrink-0 rounded-lg bg-[#e6a57e] px-4 py-3 text-sm font-medium text-white hover:bg-[#d4946d] transition-colors"
          >
            {copied ? 'Copiado!' : 'Copiar'}
          </button>
        </div>
        {data?.referralCode && (
          <p className="mt-2 text-xs text-gray-400">Codigo: <span className="font-mono font-medium text-gray-600">{data.referralCode}</span></p>
        )}
      </div>

      {/* Stats */}
      <div className="rounded-xl border border-gray-200 bg-white p-6 mb-6 shadow-sm">
        <p className="text-sm text-gray-500">Amigos que ja compraram</p>
        <p className="text-3xl font-bold text-gray-900">{data?.referralCount ?? 0}</p>
      </div>

      {/* Milestones */}
      <div className="space-y-4">
        <h2 className="text-lg font-semibold text-gray-900">Metas de Indicacao</h2>
        {data?.milestones.map((m) => (
          <div key={m.id} className={`rounded-xl border p-5 shadow-sm transition-colors ${m.reached ? 'border-green-200 bg-green-50' : 'border-gray-200 bg-white'}`}>
            <div className="flex items-center justify-between mb-3">
              <div>
                <span className="text-sm font-medium text-gray-900">
                  {m.required_referrals} {m.required_referrals === 1 ? 'indicacao' : 'indicacoes'}
                </span>
                <span className="ml-2 text-sm text-gray-500">→ cupom de {m.reward_discount_percent}%</span>
              </div>
              {m.reached && (
                <span className="rounded-full bg-green-100 px-3 py-1 text-xs font-medium text-green-700">
                  Conquistado!
                </span>
              )}
            </div>

            {/* Progress bar */}
            <div className="h-2 rounded-full bg-gray-200 overflow-hidden">
              <div
                className="h-full rounded-full bg-[#e6a57e] transition-all"
                style={{ width: `${Math.min(100, ((data?.referralCount ?? 0) / m.required_referrals) * 100)}%` }}
              />
            </div>
            <p className="mt-1 text-xs text-gray-400">{Math.min(data?.referralCount ?? 0, m.required_referrals)} de {m.required_referrals}</p>

            {/* Coupon info if earned */}
            {m.coupon_code && (
              <div className="mt-3 rounded-lg bg-white border border-green-200 px-4 py-2 flex items-center justify-between">
                <div>
                  <span className="text-xs text-gray-500">Cupom: </span>
                  <span className="font-mono font-medium text-gray-900">{m.coupon_code}</span>
                  {m.coupon_used && <span className="ml-2 text-xs text-gray-400">(usado)</span>}
                </div>
                {m.coupon_valid_until && !m.coupon_used && (
                  <span className="text-xs text-gray-400">
                    Valido ate {new Date(m.coupon_valid_until).toLocaleDateString('pt-BR')}
                  </span>
                )}
              </div>
            )}
          </div>
        ))}
      </div>
    </div>
  );
};
```

- [ ] **Step 2: Add route in user.routes.tsx**

Replace the existing `ReferralProgressPage` route with `UserReferralPage`:

```typescript
// Import at top
import { UserReferralPage } from '@pages/user/referrals/UserReferralPage';

// Replace existing /user/referrals route with:
{ path: 'referrals', element: <UserReferralPage /> },
```

- [ ] **Step 3: Commit**

```bash
git add src/pages/user/referrals/UserReferralPage.tsx src/app/routes/user.routes.tsx
git commit -m "feat(referral-v3): add client referral page with milestones UI"
```

---

### Task 6: Update Referral Binding Hook

**Files:**
- Modify: `src/hooks/referral/use-referral-binding.ts`

- [ ] **Step 1: Change lookup from referral_codes to users.referral_code + affiliate fallback**

Replace the `bindMutation` function to look up `users.referral_code` first, then fall back to `affiliate_profiles.referral_code`:

```typescript
mutationFn: async ({ code }: { code: string }) => {
  const normalizedCode = code.trim().toUpperCase();
  if (!user?.id) throw new Error('Nao autenticado');

  // Already bound?
  const { data: currentUser } = await supabase
    .from('users')
    .select('referred_by')
    .eq('id', user.id)
    .single();

  if (currentUser?.referred_by) throw new Error('Voce ja esta vinculado a um indicador');

  // 1. Try client referral: lookup users.referral_code
  let referrerId: string | null = null;

  const { data: referrerUser } = await supabase
    .from('users')
    .select('id')
    .eq('referral_code', normalizedCode)
    .single();

  if (referrerUser) {
    referrerId = referrerUser.id;
  } else {
    // 2. Fallback: affiliate referral code
    const { data: affProfile } = await supabase
      .from('affiliate_profiles')
      .select('user_id, status')
      .eq('referral_code', normalizedCode)
      .eq('status', 'approved')
      .maybeSingle();

    if (affProfile) {
      referrerId = affProfile.user_id;
    }
  }

  if (!referrerId) throw new Error('Codigo de indicacao invalido');
  if (referrerId === user.id) throw new Error('Voce nao pode usar seu proprio codigo');

  const { error } = await supabase
    .from('users')
    .update({ referred_by: referrerId })
    .eq('id', user.id);

  if (error) throw error;
},
```

- [ ] **Step 2: Commit**

```bash
git add src/hooks/referral/use-referral-binding.ts
git commit -m "feat(referral-v3): dual lookup binding (client code + affiliate code)"
```

---

### Task 7: Update Referral Tracking Hook

**Files:**
- Modify: `src/hooks/referral/use-referral-tracking.ts`

- [ ] **Step 1: Change ?ref= code lookup to users.referral_code**

Currently the hook stores the referral code in localStorage when `?ref=CODE` is detected. The code validation should now check `users.referral_code` first:

Find the validation section and update to:

```typescript
// Validate code: check users.referral_code first, then affiliate_profiles
const { data: clientReferrer } = await supabase
  .from('users')
  .select('id')
  .eq('referral_code', code)
  .maybeSingle();

if (!clientReferrer) {
  const { data: affReferrer } = await supabase
    .from('affiliate_profiles')
    .select('id')
    .eq('referral_code', code)
    .eq('status', 'approved')
    .maybeSingle();

  if (!affReferrer) return; // Invalid code
}
```

- [ ] **Step 2: Commit**

```bash
git add src/hooks/referral/use-referral-tracking.ts
git commit -m "feat(referral-v3): tracking validates against users.referral_code"
```

---

### Task 8: Update Admin Pages

**Files:**
- Modify: `src/pages/admin/AdminAffiliateTiersPage.tsx`
- Modify: `src/hooks/admin/use-admin-affiliates.ts`

- [ ] **Step 1: Remove buyer_discount_percent from AdminAffiliateTiersPage**

Find and remove the `buyer_discount_percent` column from the tiers table UI and edit form. Remove the input field, table column header, and table cell.

- [ ] **Step 2: Update approval flow in use-admin-affiliates.ts**

In the `approveMutation`, only create `referral_codes` row if `customDiscountRate > 0`:

```typescript
// Only create referral_codes if admin sets a buyer discount
if (customDiscountRate !== undefined && customDiscountRate !== null && customDiscountRate > 0) {
  const { error: codeErr } = await supabase
    .from('referral_codes')
    .upsert(
      {
        affiliate_id: affiliateId,
        code: code,
        discount_type: 'percentage',
        discount_value: customDiscountRate,
        is_active: true,
      },
      { onConflict: 'code' }
    );
  if (codeErr) throw codeErr;
}
```

- [ ] **Step 3: Remove 'referrer' type references**

In the AdminAffiliatesPage, remove the "Indicador" type display. All entries in affiliate_profiles are now type='affiliate'.

- [ ] **Step 4: Commit**

```bash
git add src/pages/admin/AdminAffiliateTiersPage.tsx src/hooks/admin/use-admin-affiliates.ts
git commit -m "feat(referral-v3): remove buyer_discount from tiers, conditional referral_codes creation"
```

---

### Task 9: Cleanup Orphaned Code

**Files:**
- Delete: `src/hooks/referral/use-validate-referral-code.ts`
- Delete: `src/hooks/referral/use-referral-progress.ts`
- Delete: `src/pages/user/referrals/ReferralProgressPage.tsx`

- [ ] **Step 1: Search for imports of deleted files**

```bash
grep -rn "use-validate-referral-code\|useValidateReferralCode\|use-referral-progress\|useReferralProgress\|ReferralProgressPage" src/ --include="*.ts" --include="*.tsx"
```

Remove any imports found.

- [ ] **Step 2: Delete the files**

```bash
rm src/hooks/referral/use-validate-referral-code.ts
rm src/hooks/referral/use-referral-progress.ts
rm src/pages/user/referrals/ReferralProgressPage.tsx
```

- [ ] **Step 3: Verify TypeScript compiles**

```bash
npx tsc --noEmit
```

- [ ] **Step 4: Commit**

```bash
git add -A
git commit -m "chore(referral-v3): remove orphaned v1/v2 referral code"
```

---

### Task 10: Run Tests and Final Verification

- [ ] **Step 1: Run full test suite**

```bash
npx vitest run
```

Check for payment-related test regressions. Existing 3DS tests should still pass.

- [ ] **Step 2: TypeScript compilation**

```bash
npx tsc --noEmit
```

- [ ] **Step 3: Verify no PROCESSING references remain**

```bash
grep -rn "PROCESSING" supabase/functions/ src/ --include="*.ts" --include="*.tsx"
```

Should return nothing.

- [ ] **Step 4: Verify no orphaned imports**

```bash
grep -rn "use-validate-referral-code\|use-referral-progress\|ReferralProgressPage\|buyer_discount_percent" src/ --include="*.ts" --include="*.tsx"
```

Should return nothing.

- [ ] **Step 5: Final commit if any fixes needed**

```bash
git add -A
git commit -m "fix(referral-v3): address test and type errors from cleanup"
```
