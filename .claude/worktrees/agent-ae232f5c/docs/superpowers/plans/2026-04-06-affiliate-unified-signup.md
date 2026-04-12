# Affiliate Unified Signup Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Allow anyone to request affiliate status — logged-in users with 1 click, new users during account signup — without needing a separate registration flow.

**Architecture:** The edge function `create-client-user` gains an optional `isAffiliate` flag. When true, it creates the affiliate profile server-side (best-effort, no rollback on failure). Frontend pages are updated to detect the flag and show appropriate UI states. PIX key is collected after admin approval, not during signup.

**Tech Stack:** Supabase Edge Functions (Deno), React 19, React Query, react-router-dom

---

### Task 1: Make `pixKey` optional in `useAffiliateProfile` hook

**Files:**
- Modify: `src/hooks/referral/use-affiliate-profile.ts:106`

- [ ] **Step 1: Update signup mutation to accept optional pixKey**

Change the `signupMutation.mutationFn` parameter from `{ pixKey: string }` to `{ pixKey?: string }` and default to null:

```typescript
mutationFn: async ({ pixKey }: { pixKey?: string } = {}) => {
```

And in the insert, change:

```typescript
pix_key: pixKey,
```

to:

```typescript
pix_key: pixKey || null,
```

- [ ] **Step 2: Verify TypeScript compiles**

Run: `npx tsc --noEmit 2>&1 | head -5`
Expected: No errors

- [ ] **Step 3: Commit**

```bash
git add src/hooks/referral/use-affiliate-profile.ts
git commit -m "refactor(referral): make pixKey optional in affiliate signup"
```

---

### Task 2: Add `isAffiliate` support to edge function `create-client-user`

**Files:**
- Modify: `supabase/functions/create-client-user/index.ts:21-38` (interface) and `:283-285` (before return)

- [ ] **Step 1: Add `isAffiliate` to the interface**

In the `CreateClientUserBody` interface (line ~21), add:

```typescript
/** Se true, cria affiliate_profiles com status pending */
isAffiliate?: boolean
```

- [ ] **Step 2: Add affiliate code generation helper**

Add this function before the `serve()` call (after the `normalizeDigits` function, around line 43):

```typescript
async function generateAffiliateCode(supabase: any, firstName: string): Promise<string> {
  const prefix = (firstName || 'USER')
    .toUpperCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^A-Z0-9]/g, '')
    .slice(0, 4)
    .padEnd(4, 'X')

  for (let attempt = 0; attempt < 10; attempt++) {
    const digits = Math.floor(1000 + Math.random() * 9000).toString()
    const candidate = `${prefix}${digits}`

    const { count } = await supabase
      .from('affiliate_profiles')
      .select('id', { count: 'exact', head: true })
      .eq('referral_code', candidate)

    if (count === 0) return candidate
  }

  return `${prefix}${Date.now().toString().slice(-4)}`
}
```

- [ ] **Step 3: Add affiliate profile creation before the final return**

Before the line `return jsonResponse({ success: true, userId }, 200)` (line ~285), add:

```typescript
    // Affiliate profile (best-effort — não faz rollback se falhar)
    let affiliateRequested = false
    if (body.isAffiliate) {
      try {
        const { data: bronzeTier } = await supabase
          .from('affiliate_tiers')
          .select('id')
          .order('sort_order', { ascending: true })
          .limit(1)
          .single()

        const affiliateCode = await generateAffiliateCode(supabase, firstName)

        const { error: affErr } = await supabase
          .from('affiliate_profiles')
          .insert({
            user_id: userId,
            type: 'affiliate',
            status: 'pending',
            tier_id: bronzeTier?.id || null,
            referral_code: affiliateCode,
            pix_key: null,
          })

        if (affErr) {
          console.warn('[create-client-user] Aviso: falha ao criar affiliate_profiles:', affErr.message)
        } else {
          affiliateRequested = true
          console.log('[create-client-user] Affiliate profile criado com sucesso:', affiliateCode)
        }
      } catch (affError) {
        console.warn('[create-client-user] Aviso: erro ao criar affiliate_profiles:', affError)
      }
    }
```

- [ ] **Step 4: Update the success return to include `affiliateRequested`**

Change:

```typescript
return jsonResponse({ success: true, userId }, 200)
```

to:

```typescript
return jsonResponse({ success: true, userId, affiliateRequested }, 200)
```

- [ ] **Step 5: Deploy the edge function**

Run: `SUPABASE_ACCESS_TOKEN='sbp_f30981240de8f3ef75b597512fb37ac8bd81038b' npx supabase functions deploy create-client-user --project-ref ubbihsxoyvkprmtaqile`
Expected: `Deployed Functions on project ubbihsxoyvkprmtaqile: create-client-user`

- [ ] **Step 6: Commit**

```bash
git add supabase/functions/create-client-user/index.ts
git commit -m "feat(referral): add isAffiliate support to create-client-user edge function"
```

---

### Task 3: Pass `isAffiliate` through frontend signup chain

**Files:**
- Modify: `src/utils/auth/safe-signup-user.ts:9-26` and `:43-65`
- Modify: `src/components/auth/UserSignupForm/UserSignupForm.tsx:17-19` and `:326-344`
- Modify: `src/pages/auth/user/SignupPage.tsx`

- [ ] **Step 1: Add `isAffiliate` to `UserSignupData` interface**

In `src/utils/auth/safe-signup-user.ts`, add to the `UserSignupData` interface:

```typescript
/** Se true, cria perfil de afiliado junto com a conta */
isAffiliate?: boolean;
```

- [ ] **Step 2: Pass `isAffiliate` in the edge function call body**

In `src/utils/auth/safe-signup-user.ts`, inside `safeCreateUserClient`, add to the body object passed to `supabase.functions.invoke('create-client-user', { body: { ... } })`:

```typescript
isAffiliate: data.isAffiliate || false,
```

- [ ] **Step 3: Add `isAffiliate` prop to `UserSignupForm`**

In `src/components/auth/UserSignupForm/UserSignupForm.tsx`, update the props interface:

```typescript
interface UserSignupFormProps {
  onSuccess?: () => void;
  onError?: (error: string) => void;
  isAffiliate?: boolean;
}
```

And destructure it:

```typescript
export const UserSignupForm: React.FC<UserSignupFormProps> = ({ onSuccess, onError, isAffiliate }) => {
```

- [ ] **Step 4: Pass `isAffiliate` to `safeCreateUserClient` in the form submit**

In `UserSignupForm.tsx`, in `handleSubmit`, update the `signupData` object to include:

```typescript
const signupData: UserSignupData = {
  // ... existing fields ...
  isAffiliate: isAffiliate || false,
};
```

- [ ] **Step 5: Update `SignupPage` to detect `?affiliate=true` and pass it through**

In `src/pages/auth/user/SignupPage.tsx`, add `useSearchParams` import and detect the flag:

```typescript
import { useNavigate, useSearchParams } from 'react-router-dom';
```

Inside the component:

```typescript
const [searchParams] = useSearchParams();
const isAffiliate = searchParams.get('affiliate') === 'true';
```

Update `handleSignupSuccess`:

```typescript
const handleSignupSuccess = () => {
  if (isAffiliate) {
    localStorage.setItem('affiliate_signup', 'true');
  }
  navigate('/user/verify-email', { replace: true });
};
```

Pass the prop to the form:

```typescript
<UserSignupForm
  onSuccess={handleSignupSuccess}
  onError={handleError}
  isAffiliate={isAffiliate}
/>
```

Also add a banner at the top of the signup form when `isAffiliate` is true. After the subtitle `<p>` and before `<div className={s['signup-body']}>`:

```typescript
{isAffiliate && (
  <div style={{ margin: '0 1.5rem 1rem', padding: '0.75rem 1rem', background: '#fef3c7', borderRadius: 8, fontSize: '0.875rem', color: '#92400e' }}>
    Apos criar sua conta, seu pedido de afiliado sera enviado para analise automaticamente.
  </div>
)}
```

- [ ] **Step 6: Verify TypeScript compiles**

Run: `npx tsc --noEmit 2>&1 | head -5`
Expected: No errors

- [ ] **Step 7: Commit**

```bash
git add src/utils/auth/safe-signup-user.ts src/components/auth/UserSignupForm/UserSignupForm.tsx src/pages/auth/user/SignupPage.tsx
git commit -m "feat(referral): pass isAffiliate flag through signup chain"
```

---

### Task 4: Show affiliate banner on VerifyEmailPage

**Files:**
- Modify: `src/pages/auth/user/VerifyEmailPage.tsx:162-167`

- [ ] **Step 1: Add affiliate signup banner**

In `VerifyEmailPage.tsx`, inside the component (after the state declarations, around line 27), add:

```typescript
const [isAffiliateSignup] = useState(() => {
  const flag = localStorage.getItem('affiliate_signup');
  if (flag === 'true') {
    localStorage.removeItem('affiliate_signup');
    return true;
  }
  return false;
});
```

Then in the JSX, right after `<p className={s['user-verify-email-subtitle']}>...</p>` (line ~167), add:

```typescript
{isAffiliateSignup && (
  <div style={{ margin: '0 0 1rem', padding: '0.75rem 1rem', background: '#d1fae5', borderRadius: 8, fontSize: '0.875rem', color: '#065f46', textAlign: 'center' }}>
    Seu pedido para ser afiliado foi enviado para analise. Voce recebera um email quando for aprovado.
  </div>
)}
```

- [ ] **Step 2: Verify TypeScript compiles**

Run: `npx tsc --noEmit 2>&1 | head -5`
Expected: No errors

- [ ] **Step 3: Commit**

```bash
git add src/pages/auth/user/VerifyEmailPage.tsx
git commit -m "feat(referral): show affiliate signup banner on email verification page"
```

---

### Task 5: Update AffiliateLandingPage with smart CTA

**Files:**
- Modify: `src/pages/public/AffiliateLandingPage.tsx`

- [ ] **Step 1: Rewrite CTA logic for logged-in vs not-logged-in users**

Replace the existing imports and CTA logic. The full updated component:

Add imports at the top:

```typescript
import { useState } from 'react';
import { useAffiliateProfile } from '@hooks/referral/use-affiliate-profile';
```

Inside the component, after `const { user } = useAuth();`, add:

```typescript
const { profile, isLoading: isLoadingProfile, isApproved, isPending, signup, isSigningUp } = useAffiliateProfile();
const [signupSuccess, setSignupSuccess] = useState(false);
const [signupError, setSignupError] = useState('');
```

Replace the `handleCTA` function with:

```typescript
const handleCTA = async () => {
  if (!user) {
    navigate('/user/signup?affiliate=true');
    return;
  }
  // Logged in — create affiliate profile directly
  setSignupError('');
  try {
    await signup({});
    setSignupSuccess(true);
  } catch (err) {
    setSignupError(err instanceof Error ? err.message : 'Erro ao enviar cadastro');
  }
};
```

Replace the Hero section CTA button with a conditional block:

```typescript
{/* CTA — dynamic based on auth + affiliate state */}
{isLoadingProfile ? null : isApproved ? (
  <div style={{ padding: '1rem', background: '#d1fae5', borderRadius: 8, textAlign: 'center' }}>
    <p style={{ fontWeight: 500, color: '#065f46', marginBottom: '0.5rem' }}>Voce ja e afiliado!</p>
    <button onClick={() => navigate('/user/affiliate')} style={{ padding: '0.625rem 1.5rem', background: '#e6a57e', color: 'white', border: 'none', borderRadius: 8, cursor: 'pointer', fontWeight: 600 }}>
      Acessar painel
    </button>
  </div>
) : isPending || signupSuccess ? (
  <div style={{ padding: '1rem', background: '#fef3c7', borderRadius: 8, textAlign: 'center' }}>
    <p style={{ fontWeight: 500, color: '#92400e' }}>Seu cadastro esta em analise.</p>
    <p style={{ fontSize: '0.875rem', color: '#92400e' }}>Voce recebera um email quando for aprovado.</p>
  </div>
) : (
  <>
    <button onClick={handleCTA} disabled={isSigningUp} style={{ padding: '0.875rem 2rem', background: isSigningUp ? '#d1d5db' : '#e6a57e', color: 'white', border: 'none', borderRadius: 8, cursor: isSigningUp ? 'not-allowed' : 'pointer', fontWeight: 600, fontSize: '1rem' }}>
      {isSigningUp ? 'Enviando...' : 'Quero ser afiliado'}
    </button>
    {signupError && <p style={{ color: '#dc2626', fontSize: '0.875rem', marginTop: '0.5rem' }}>{signupError}</p>}
  </>
)}
```

Apply the same CTA pattern to the bottom CTA section (replace the existing bottom button with the same conditional, or simplify to just show the button for non-approved/non-pending).

- [ ] **Step 2: Verify TypeScript compiles**

Run: `npx tsc --noEmit 2>&1 | head -5`
Expected: No errors

- [ ] **Step 3: Commit**

```bash
git add src/pages/public/AffiliateLandingPage.tsx
git commit -m "feat(referral): smart CTA on affiliate landing page for logged-in users"
```

---

### Task 6: Simplify AffiliateSignupPage (remove PIX form)

**Files:**
- Modify: `src/pages/user/affiliate/AffiliateSignupPage.tsx`

- [ ] **Step 1: Rewrite to 1-click signup without PIX**

Replace the entire component with:

```typescript
import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAffiliateProfile } from '@hooks/referral/use-affiliate-profile';

export const AffiliateSignupPage: React.FC = () => {
  const navigate = useNavigate();
  const { profile, isLoading, tiers, signup, isSigningUp, isApproved } = useAffiliateProfile();
  const [success, setSuccess] = useState(false);
  const [error, setError] = useState('');

  if (isLoading) {
    return (
      <div style={{ padding: '2rem', textAlign: 'center' }}>
        <p>Carregando...</p>
      </div>
    );
  }

  // Already approved — redirect to dashboard
  if (isApproved) {
    return (
      <div style={{ maxWidth: 600, margin: '0 auto', padding: '2rem', textAlign: 'center' }}>
        <h1 style={{ fontSize: '1.5rem', fontWeight: 600, marginBottom: '1rem' }}>Voce ja e afiliado!</h1>
        <button
          onClick={() => navigate('/user/affiliate')}
          style={{ padding: '0.75rem 1.5rem', background: '#e6a57e', color: 'white', border: 'none', borderRadius: 8, cursor: 'pointer', fontWeight: 500 }}
        >
          Acessar painel de afiliado
        </button>
      </div>
    );
  }

  // Has profile (pending/rejected/suspended)
  if (profile) {
    return (
      <div style={{ maxWidth: 600, margin: '0 auto', padding: '2rem' }}>
        <h1 style={{ fontSize: '1.5rem', fontWeight: 600, marginBottom: '1rem' }}>Programa de Afiliados</h1>
        {profile.status === 'pending' && (
          <div style={{ padding: '1rem', background: '#fef3c7', borderRadius: 8 }}>
            <p style={{ fontWeight: 500 }}>Cadastro em analise</p>
            <p style={{ fontSize: '0.875rem', color: '#92400e' }}>
              Seu cadastro esta sendo analisado pela equipe Modify. Voce recebera um email quando for aprovado.
            </p>
          </div>
        )}
        {profile.status === 'rejected' && (
          <div style={{ padding: '1rem', background: '#fee2e2', borderRadius: 8 }}>
            <p style={{ fontWeight: 500 }}>Cadastro nao aprovado</p>
            <p style={{ fontSize: '0.875rem', color: '#991b1b' }}>Infelizmente seu cadastro nao foi aprovado neste momento.</p>
          </div>
        )}
        {profile.status === 'suspended' && (
          <div style={{ padding: '1rem', background: '#fee2e2', borderRadius: 8 }}>
            <p style={{ fontWeight: 500 }}>Conta suspensa</p>
            <p style={{ fontSize: '0.875rem', color: '#991b1b' }}>Sua conta de afiliado foi suspensa. Entre em contato com o suporte.</p>
          </div>
        )}
      </div>
    );
  }

  // Success state
  if (success) {
    return (
      <div style={{ maxWidth: 600, margin: '0 auto', padding: '2rem', textAlign: 'center' }}>
        <h1 style={{ fontSize: '1.5rem', fontWeight: 600, marginBottom: '1rem' }}>Cadastro enviado!</h1>
        <p style={{ marginBottom: '1rem' }}>Seu cadastro como afiliado foi enviado para analise. Voce recebera um email quando for aprovado.</p>
        <button
          onClick={() => navigate('/user/personal-data')}
          style={{ padding: '0.75rem 1.5rem', background: '#e6a57e', color: 'white', border: 'none', borderRadius: 8, cursor: 'pointer', fontWeight: 500 }}
        >
          Voltar para minha conta
        </button>
      </div>
    );
  }

  // No profile — show 1-click signup
  const handleSignup = async () => {
    setError('');
    try {
      await signup({});
      setSuccess(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erro ao cadastrar');
    }
  };

  return (
    <div style={{ maxWidth: 600, margin: '0 auto', padding: '2rem' }}>
      <h1 style={{ fontSize: '1.5rem', fontWeight: 600, marginBottom: '0.5rem' }}>Quero ser afiliado</h1>
      <p style={{ color: '#6b7280', marginBottom: '1.5rem' }}>
        Ganhe comissoes indicando produtos da Modify para seus seguidores e amigos.
      </p>

      {tiers.length > 0 && (
        <div style={{ marginBottom: '1.5rem', padding: '1rem', background: '#f9fafb', borderRadius: 8 }}>
          <h3 style={{ fontSize: '0.875rem', fontWeight: 600, marginBottom: '0.5rem' }}>Niveis de comissao</h3>
          {tiers.map(tier => (
            <div key={tier.id} style={{ display: 'flex', justifyContent: 'space-between', padding: '0.25rem 0', fontSize: '0.875rem' }}>
              <span>{tier.name}</span>
              <span style={{ fontWeight: 500 }}>{tier.commission_percent}% — a partir de {tier.min_sales_count} vendas</span>
            </div>
          ))}
        </div>
      )}

      <button
        onClick={handleSignup}
        disabled={isSigningUp}
        style={{
          width: '100%', padding: '0.75rem',
          background: isSigningUp ? '#d1d5db' : '#e6a57e',
          color: 'white', border: 'none', borderRadius: 8,
          cursor: isSigningUp ? 'not-allowed' : 'pointer',
          fontWeight: 500, fontSize: '0.875rem',
        }}
      >
        {isSigningUp ? 'Enviando...' : 'Enviar cadastro de afiliado'}
      </button>
      {error && <p style={{ color: '#dc2626', fontSize: '0.75rem', marginTop: '0.5rem' }}>{error}</p>}

      <p style={{ fontSize: '0.75rem', color: '#9ca3af', marginTop: '1rem', textAlign: 'center' }}>
        Sua chave PIX sera solicitada apos a aprovacao do cadastro.
      </p>
    </div>
  );
};
```

- [ ] **Step 2: Verify TypeScript compiles**

Run: `npx tsc --noEmit 2>&1 | head -5`
Expected: No errors

- [ ] **Step 3: Commit**

```bash
git add src/pages/user/affiliate/AffiliateSignupPage.tsx
git commit -m "refactor(referral): simplify AffiliateSignupPage to 1-click without PIX"
```

---

### Task 7: Add PIX warning to AffiliateSettingsPage

**Files:**
- Modify: `src/pages/user/affiliate/AffiliateSettingsPage.tsx`

- [ ] **Step 1: Add PIX key missing warning**

In `AffiliateSettingsPage.tsx`, find the PIX key section. After the line `const pixKey = profile?.pix_key ?? '';` (line ~50), the existing JSX for PIX already has an input and save button.

Add a warning banner right before the PIX input section, inside the return JSX. Find where the PIX section starts and add before it:

```typescript
{!pixKey && (
  <div style={{ margin: '0 0 1.5rem', padding: '1rem', background: '#fef3c7', border: '2px solid #f59e0b', borderRadius: 8 }}>
    <p style={{ fontWeight: 600, color: '#92400e', marginBottom: '0.25rem' }}>Chave PIX nao configurada</p>
    <p style={{ fontSize: '0.875rem', color: '#92400e' }}>
      Configure sua chave PIX abaixo para poder solicitar saques de suas comissoes.
    </p>
  </div>
)}
```

- [ ] **Step 2: Verify TypeScript compiles**

Run: `npx tsc --noEmit 2>&1 | head -5`
Expected: No errors

- [ ] **Step 3: Commit**

```bash
git add src/pages/user/affiliate/AffiliateSettingsPage.tsx
git commit -m "feat(referral): show PIX key warning on affiliate settings page"
```

---

### Task 8: Update Header menu for affiliate states

**Files:**
- Modify: `src/components/layout/Header/Header.tsx:30,157-158,536-538,705-706`

- [ ] **Step 1: Extract `isPending` from hook and update navigation**

Change line 30 from:

```typescript
const { isApproved: isAffiliateApproved } = useAffiliateProfile();
```

to:

```typescript
const { isApproved: isAffiliateApproved, isPending: isAffiliatePending } = useAffiliateProfile();
```

Update `handleNavigateToAffiliate` (line ~157):

```typescript
const handleNavigateToAffiliate = () => {
  if (isAffiliateApproved) {
    navigate('/user/affiliate');
  } else if (user) {
    navigate('/user/affiliate/signup');
  } else {
    navigate('/afiliados');
  }
  setIsProfileDropdownOpen(false);
};
```

Update the menu text in both desktop dropdown (line ~536) and mobile drawer (line ~705). For both buttons, change the span text:

```typescript
<span>{isAffiliateApproved ? 'Painel de Afiliado' : isAffiliatePending ? 'Afiliado (em analise)' : 'Programa de Afiliados'}</span>
```

- [ ] **Step 2: Verify TypeScript compiles**

Run: `npx tsc --noEmit 2>&1 | head -5`
Expected: No errors

- [ ] **Step 3: Commit**

```bash
git add src/components/layout/Header/Header.tsx
git commit -m "feat(referral): update header menu for affiliate pending state"
```

---

### Task 9: Final verification

**Files:** None (testing only)

- [ ] **Step 1: TypeScript check**

Run: `npx tsc --noEmit`
Expected: 0 errors

- [ ] **Step 2: ESLint check**

Run: `npx eslint src/hooks/referral/use-affiliate-profile.ts src/pages/public/AffiliateLandingPage.tsx src/pages/user/affiliate/AffiliateSignupPage.tsx src/pages/user/affiliate/AffiliateSettingsPage.tsx src/pages/auth/user/SignupPage.tsx src/pages/auth/user/VerifyEmailPage.tsx src/components/auth/UserSignupForm/UserSignupForm.tsx src/components/layout/Header/Header.tsx src/utils/auth/safe-signup-user.ts --no-error-on-unmatched-pattern`
Expected: 0 errors

- [ ] **Step 3: Build**

Run: `npm run build`
Expected: Build succeeds

- [ ] **Step 4: Run unit tests**

Run: `npx vitest run src/pages/__tests__/referral/`
Expected: 67 passed

- [ ] **Step 5: Run E2E test**

Run: `SUPABASE_SERVICE_ROLE_KEY='...' node scripts/test-referral-e2e.mjs`
Expected: 48 passed, 0 failed
