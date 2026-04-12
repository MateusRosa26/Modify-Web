# Referral System Part 3: Affiliate Signup + Profile — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Create the affiliate profile hook, signup page, public landing page, and integrate into routing/navigation so users can sign up as affiliates.

**Architecture:** Hook `useAffiliateProfile` manages affiliate CRUD via Supabase. Signup page at `/user/affiliate/signup` collects PIX key and creates the profile. Landing page at `/afiliados` is a public marketing page with CTA. Routes added to existing route files. Header dropdown gets "Afiliado" link.

**Tech Stack:** React 19, TypeScript, Supabase JS, React Query, React Router

**Spec:** `docs/superpowers/specs/2026-04-01-referral-affiliate-system-design.md` — Fluxos A, Seção 5

---

### Task 1: Create useAffiliateProfile hook

**Files:**
- Create: `src/hooks/referral/use-affiliate-profile.ts`

- [ ] **Step 1: Create the hook**

```typescript
/**
 * useAffiliateProfile — Manages affiliate profile for the logged-in user.
 * Handles: fetch profile, signup (create), update PIX key.
 */

import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@lib/supabase';
import { useAuth } from '@contexts/AuthContext';

export interface AffiliateProfile {
  id: string;
  user_id: string;
  type: 'affiliate' | 'referrer';
  status: 'pending' | 'approved' | 'rejected' | 'suspended';
  tier_id: string | null;
  custom_commission_rate: number | null;
  pix_key: string | null;
  referral_code: string;
  total_sales_count: number;
  total_sales_amount: number;
  balance: number;
  pending_balance: number;
  created_at: string;
  approved_at: string | null;
}

export interface AffiliateTier {
  id: string;
  name: string;
  commission_percent: number;
  min_sales_count: number;
  sort_order: number;
}

const QUERY_KEY = 'affiliate-profile';

/**
 * Generate a unique affiliate code.
 * Format: PREFIX (first 4 chars of user name) + 4 random digits.
 * Retries up to 10 times for uniqueness.
 */
async function generateAffiliateCode(userName: string): Promise<string> {
  const prefix = (userName || 'USER')
    .toUpperCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^A-Z0-9]/g, '')
    .slice(0, 4)
    .padEnd(4, 'X');

  for (let attempt = 0; attempt < 10; attempt++) {
    const digits = Math.floor(1000 + Math.random() * 9000).toString();
    const candidate = `${prefix}${digits}`;

    const { count } = await supabase
      .from('affiliate_profiles')
      .select('id', { count: 'exact', head: true })
      .eq('referral_code', candidate);

    if (count === 0) return candidate;
  }

  return `${prefix}${Date.now().toString().slice(-4)}`;
}

export function useAffiliateProfile() {
  const { user } = useAuth();
  const queryClient = useQueryClient();

  // Fetch affiliate profile
  const { data: profile, isLoading, error } = useQuery({
    queryKey: [QUERY_KEY, user?.id],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('affiliate_profiles')
        .select('*')
        .eq('user_id', user!.id)
        .maybeSingle();

      if (error) throw error;
      return data as AffiliateProfile | null;
    },
    enabled: !!user,
    staleTime: 30_000,
  });

  // Fetch tiers (public)
  const { data: tiers } = useQuery({
    queryKey: ['affiliate-tiers'],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('affiliate_tiers')
        .select('*')
        .order('sort_order');

      if (error) throw error;
      return data as AffiliateTier[];
    },
    staleTime: 5 * 60 * 1000, // 5 min
  });

  // Signup mutation
  const signupMutation = useMutation({
    mutationFn: async ({ pixKey }: { pixKey: string }) => {
      if (!user) throw new Error('Usuário não autenticado');

      // Get user name for code generation
      const { data: userData } = await supabase
        .from('users')
        .select('name')
        .eq('id', user.id)
        .single();

      const code = await generateAffiliateCode(userData?.name || '');

      // Get initial tier (lowest sort_order)
      const { data: initialTier } = await supabase
        .from('affiliate_tiers')
        .select('id')
        .order('sort_order', { ascending: true })
        .limit(1)
        .single();

      const { data, error } = await supabase
        .from('affiliate_profiles')
        .insert({
          user_id: user.id,
          type: 'affiliate',
          status: 'pending',
          tier_id: initialTier?.id || null,
          pix_key: pixKey,
          referral_code: code,
        })
        .select()
        .single();

      if (error) throw error;
      return data as AffiliateProfile;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [QUERY_KEY] });
    },
  });

  // Update PIX key mutation
  const updatePixKeyMutation = useMutation({
    mutationFn: async ({ pixKey }: { pixKey: string }) => {
      if (!profile) throw new Error('Perfil não encontrado');

      const { error } = await supabase
        .from('affiliate_profiles')
        .update({ pix_key: pixKey })
        .eq('id', profile.id);

      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [QUERY_KEY] });
    },
  });

  // Get current commission rate (custom or from tier)
  const commissionRate = profile?.custom_commission_rate
    ?? tiers?.find(t => t.id === profile?.tier_id)?.commission_percent
    ?? null;

  return {
    profile,
    isLoading,
    error,
    tiers: tiers || [],
    commissionRate,
    isAffiliate: !!profile && profile.type === 'affiliate',
    isApproved: profile?.status === 'approved',
    isPending: profile?.status === 'pending',
    signup: signupMutation.mutateAsync,
    isSigningUp: signupMutation.isPending,
    signupError: signupMutation.error,
    updatePixKey: updatePixKeyMutation.mutateAsync,
    isUpdatingPixKey: updatePixKeyMutation.isPending,
  };
}
```

- [ ] **Step 2: Verify TypeScript**

Run: `npx tsc --noEmit`
Expected: No errors

- [ ] **Step 3: Commit**

```bash
git add src/hooks/referral/use-affiliate-profile.ts
git commit -m "feat(referral): add useAffiliateProfile hook with signup and PIX update"
```

---

### Task 2: Create AffiliateSignupPage

**Files:**
- Create: `src/pages/user/affiliate/AffiliateSignupPage.tsx`

- [ ] **Step 1: Create the signup page**

A simple form page following the existing user page patterns. Collects PIX key, shows tier info, creates affiliate profile.

```typescript
import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAffiliateProfile } from '@hooks/referral/use-affiliate-profile';

export const AffiliateSignupPage: React.FC = () => {
  const navigate = useNavigate();
  const { profile, isLoading, tiers, signup, isSigningUp, signupError } = useAffiliateProfile();
  const [pixKey, setPixKey] = useState('');
  const [pixError, setPixError] = useState('');
  const [success, setSuccess] = useState(false);

  // If already signed up, show status
  if (isLoading) {
    return (
      <div style={{ padding: '2rem', textAlign: 'center' }}>
        <p>Carregando...</p>
      </div>
    );
  }

  if (profile) {
    return (
      <div style={{ maxWidth: 600, margin: '0 auto', padding: '2rem' }}>
        <h1 style={{ fontSize: '1.5rem', fontWeight: 600, marginBottom: '1rem' }}>
          Programa de Afiliados
        </h1>
        {profile.status === 'pending' && (
          <div style={{ padding: '1rem', background: '#fef3c7', borderRadius: 8, marginBottom: '1rem' }}>
            <p style={{ fontWeight: 500 }}>Cadastro em analise</p>
            <p style={{ fontSize: '0.875rem', color: '#92400e' }}>
              Seu cadastro esta sendo analisado pela equipe Modify. Voce recebera um email quando for aprovado.
            </p>
          </div>
        )}
        {profile.status === 'approved' && (
          <div style={{ padding: '1rem', background: '#d1fae5', borderRadius: 8, marginBottom: '1rem' }}>
            <p style={{ fontWeight: 500 }}>Cadastro aprovado!</p>
            <p style={{ fontSize: '0.875rem', color: '#065f46' }}>
              Seu codigo de afiliado: <strong>{profile.referral_code}</strong>
            </p>
          </div>
        )}
        {profile.status === 'rejected' && (
          <div style={{ padding: '1rem', background: '#fee2e2', borderRadius: 8, marginBottom: '1rem' }}>
            <p style={{ fontWeight: 500 }}>Cadastro nao aprovado</p>
            <p style={{ fontSize: '0.875rem', color: '#991b1b' }}>
              Infelizmente seu cadastro nao foi aprovado neste momento.
            </p>
          </div>
        )}
        {profile.status === 'suspended' && (
          <div style={{ padding: '1rem', background: '#fee2e2', borderRadius: 8, marginBottom: '1rem' }}>
            <p style={{ fontWeight: 500 }}>Conta suspensa</p>
            <p style={{ fontSize: '0.875rem', color: '#991b1b' }}>
              Sua conta de afiliado foi suspensa. Entre em contato com o suporte.
            </p>
          </div>
        )}
      </div>
    );
  }

  if (success) {
    return (
      <div style={{ maxWidth: 600, margin: '0 auto', padding: '2rem', textAlign: 'center' }}>
        <h1 style={{ fontSize: '1.5rem', fontWeight: 600, marginBottom: '1rem' }}>
          Cadastro enviado!
        </h1>
        <p style={{ marginBottom: '1rem' }}>
          Seu cadastro como afiliado foi enviado para analise. Voce recebera um email quando for aprovado.
        </p>
        <button
          onClick={() => navigate('/user/personal-data')}
          style={{
            padding: '0.75rem 1.5rem',
            background: '#e6a57e',
            color: 'white',
            border: 'none',
            borderRadius: 8,
            cursor: 'pointer',
            fontWeight: 500,
          }}
        >
          Voltar para minha conta
        </button>
      </div>
    );
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setPixError('');

    const trimmed = pixKey.trim();
    if (!trimmed) {
      setPixError('Informe sua chave PIX');
      return;
    }

    try {
      await signup({ pixKey: trimmed });
      setSuccess(true);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Erro ao cadastrar';
      setPixError(msg);
    }
  };

  return (
    <div style={{ maxWidth: 600, margin: '0 auto', padding: '2rem' }}>
      <h1 style={{ fontSize: '1.5rem', fontWeight: 600, marginBottom: '0.5rem' }}>
        Quero ser afiliado
      </h1>
      <p style={{ color: '#6b7280', marginBottom: '1.5rem' }}>
        Ganhe comissoes indicando produtos da Modify para seus seguidores e amigos.
      </p>

      {/* Tiers info */}
      {tiers.length > 0 && (
        <div style={{ marginBottom: '1.5rem', padding: '1rem', background: '#f9fafb', borderRadius: 8 }}>
          <h3 style={{ fontSize: '0.875rem', fontWeight: 600, marginBottom: '0.5rem' }}>
            Niveis de comissao
          </h3>
          {tiers.map(tier => (
            <div key={tier.id} style={{ display: 'flex', justifyContent: 'space-between', padding: '0.25rem 0', fontSize: '0.875rem' }}>
              <span>{tier.name}</span>
              <span style={{ fontWeight: 500 }}>{tier.commission_percent}% — a partir de {tier.min_sales_count} vendas</span>
            </div>
          ))}
        </div>
      )}

      <form onSubmit={handleSubmit}>
        <div style={{ marginBottom: '1rem' }}>
          <label style={{ display: 'block', fontWeight: 500, marginBottom: '0.25rem' }}>
            Chave PIX
          </label>
          <p style={{ fontSize: '0.75rem', color: '#6b7280', marginBottom: '0.5rem' }}>
            Usada para receber seus pagamentos de comissao.
          </p>
          <input
            type="text"
            value={pixKey}
            onChange={(e) => setPixKey(e.target.value)}
            placeholder="CPF, email, telefone ou chave aleatoria"
            style={{
              width: '100%',
              padding: '0.625rem 0.75rem',
              border: '1px solid #d1d5db',
              borderRadius: 6,
              fontSize: '0.875rem',
            }}
          />
          {pixError && (
            <p style={{ color: '#dc2626', fontSize: '0.75rem', marginTop: '0.25rem' }}>{pixError}</p>
          )}
          {signupError && (
            <p style={{ color: '#dc2626', fontSize: '0.75rem', marginTop: '0.25rem' }}>
              {signupError instanceof Error ? signupError.message : 'Erro ao cadastrar'}
            </p>
          )}
        </div>

        <button
          type="submit"
          disabled={isSigningUp}
          style={{
            width: '100%',
            padding: '0.75rem',
            background: isSigningUp ? '#d1d5db' : '#e6a57e',
            color: 'white',
            border: 'none',
            borderRadius: 8,
            cursor: isSigningUp ? 'not-allowed' : 'pointer',
            fontWeight: 500,
            fontSize: '0.875rem',
          }}
        >
          {isSigningUp ? 'Cadastrando...' : 'Enviar cadastro'}
        </button>
      </form>
    </div>
  );
};
```

- [ ] **Step 2: Verify TypeScript**

Run: `npx tsc --noEmit`
Expected: No errors

- [ ] **Step 3: Commit**

```bash
git add src/pages/user/affiliate/AffiliateSignupPage.tsx
git commit -m "feat(referral): add AffiliateSignupPage with PIX form and status display"
```

---

### Task 3: Create AffiliateLandingPage

**Files:**
- Create: `src/pages/public/AffiliateLandingPage.tsx`

- [ ] **Step 1: Create the landing page**

A simple marketing page following the existing public page patterns. Shows benefits, tiers, and CTA to sign up.

```typescript
import React from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '@contexts/AuthContext';
import { useQuery } from '@tanstack/react-query';
import { supabase } from '@lib/supabase';
import type { AffiliateTier } from '@hooks/referral/use-affiliate-profile';

export const AffiliateLandingPage: React.FC = () => {
  const navigate = useNavigate();
  const { user } = useAuth();

  const { data: tiers } = useQuery({
    queryKey: ['affiliate-tiers'],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('affiliate_tiers')
        .select('*')
        .order('sort_order');
      if (error) throw error;
      return data as AffiliateTier[];
    },
    staleTime: 5 * 60 * 1000,
  });

  const handleCTA = () => {
    if (user) {
      navigate('/user/affiliate/signup');
    } else {
      navigate('/login?redirect=/user/affiliate/signup');
    }
  };

  return (
    <div style={{ maxWidth: 800, margin: '0 auto', padding: '3rem 1.5rem' }}>
      {/* Hero */}
      <div style={{ textAlign: 'center', marginBottom: '3rem' }}>
        <h1 style={{ fontSize: '2rem', fontWeight: 700, color: '#1f2937', marginBottom: '0.75rem' }}>
          Programa de Afiliados Modify
        </h1>
        <p style={{ fontSize: '1.125rem', color: '#6b7280', maxWidth: 500, margin: '0 auto 1.5rem' }}>
          Indique produtos de moda independente e ganhe comissoes por cada venda.
        </p>
        <button
          onClick={handleCTA}
          style={{
            padding: '0.875rem 2rem',
            background: '#e6a57e',
            color: 'white',
            border: 'none',
            borderRadius: 8,
            cursor: 'pointer',
            fontWeight: 600,
            fontSize: '1rem',
          }}
        >
          Quero ser afiliado
        </button>
      </div>

      {/* How it works */}
      <div style={{ marginBottom: '3rem' }}>
        <h2 style={{ fontSize: '1.25rem', fontWeight: 600, marginBottom: '1rem', textAlign: 'center' }}>
          Como funciona
        </h2>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '1.5rem' }}>
          {[
            { step: '1', title: 'Cadastre-se', desc: 'Crie sua conta gratuita de afiliado em menos de 1 minuto.' },
            { step: '2', title: 'Compartilhe', desc: 'Receba seu link exclusivo e divulgue para seus seguidores.' },
            { step: '3', title: 'Ganhe', desc: 'Receba comissao por cada venda feita atraves do seu link.' },
          ].map(item => (
            <div key={item.step} style={{ textAlign: 'center', padding: '1.5rem', background: '#f9fafb', borderRadius: 12 }}>
              <div style={{
                width: 40, height: 40, borderRadius: '50%', background: '#e6a57e', color: 'white',
                display: 'flex', alignItems: 'center', justifyContent: 'center',
                fontWeight: 700, margin: '0 auto 0.75rem',
              }}>
                {item.step}
              </div>
              <h3 style={{ fontWeight: 600, marginBottom: '0.25rem' }}>{item.title}</h3>
              <p style={{ fontSize: '0.875rem', color: '#6b7280' }}>{item.desc}</p>
            </div>
          ))}
        </div>
      </div>

      {/* Tiers */}
      {tiers && tiers.length > 0 && (
        <div style={{ marginBottom: '3rem' }}>
          <h2 style={{ fontSize: '1.25rem', fontWeight: 600, marginBottom: '1rem', textAlign: 'center' }}>
            Niveis de comissao
          </h2>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: '1rem' }}>
            {tiers.map(tier => (
              <div key={tier.id} style={{
                textAlign: 'center', padding: '1.5rem', borderRadius: 12,
                border: '2px solid #e5e7eb', background: 'white',
              }}>
                <h3 style={{ fontWeight: 600, marginBottom: '0.5rem' }}>{tier.name}</h3>
                <div style={{ fontSize: '2rem', fontWeight: 700, color: '#e6a57e' }}>
                  {tier.commission_percent}%
                </div>
                <p style={{ fontSize: '0.75rem', color: '#6b7280', marginTop: '0.25rem' }}>
                  a partir de {tier.min_sales_count} vendas
                </p>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Benefits */}
      <div style={{ marginBottom: '3rem' }}>
        <h2 style={{ fontSize: '1.25rem', fontWeight: 600, marginBottom: '1rem', textAlign: 'center' }}>
          Beneficios
        </h2>
        <ul style={{ listStyle: 'none', padding: 0, maxWidth: 500, margin: '0 auto' }}>
          {[
            'Comissoes progressivas — quanto mais vende, mais ganha',
            'Link e codigo exclusivos para compartilhar',
            'Saques via PIX direto na sua conta',
            'Dashboard completo com suas vendas e comissoes',
            'Programa gratuito — sem custos para participar',
          ].map((benefit, i) => (
            <li key={i} style={{ padding: '0.5rem 0', fontSize: '0.875rem', display: 'flex', gap: '0.5rem' }}>
              <span style={{ color: '#e6a57e', fontWeight: 700 }}>✓</span>
              {benefit}
            </li>
          ))}
        </ul>
      </div>

      {/* Bottom CTA */}
      <div style={{ textAlign: 'center' }}>
        <button
          onClick={handleCTA}
          style={{
            padding: '0.875rem 2rem',
            background: '#e6a57e',
            color: 'white',
            border: 'none',
            borderRadius: 8,
            cursor: 'pointer',
            fontWeight: 600,
            fontSize: '1rem',
          }}
        >
          Comecar agora
        </button>
      </div>
    </div>
  );
};
```

- [ ] **Step 2: Verify TypeScript**

Run: `npx tsc --noEmit`
Expected: No errors

- [ ] **Step 3: Commit**

```bash
git add src/pages/public/AffiliateLandingPage.tsx
git commit -m "feat(referral): add AffiliateLandingPage with tiers and CTA"
```

---

### Task 4: Add routes and Header navigation

**Files:**
- Modify: `src/app/routes/user.routes.tsx`
- Modify: `src/app/routes/public.routes.tsx`
- Modify: `src/components/layout/Header/Header.tsx`

- [ ] **Step 1: Add user route for affiliate signup**

In `src/app/routes/user.routes.tsx`:

Add import at top:
```typescript
import { AffiliateSignupPage } from '@pages/user/affiliate/AffiliateSignupPage';
```

Add route inside the `UserRoutes` component (after the last existing route, before the closing `</>`):
```tsx
<Route
  path="/user/affiliate/signup"
  element={
    <UserProtectedRoute>
      <UserLayout>
        <AffiliateSignupPage />
      </UserLayout>
    </UserProtectedRoute>
  }
/>
```

- [ ] **Step 2: Add public route for affiliate landing page**

In `src/app/routes/public.routes.tsx`:

Add lazy import at top (after other lazy imports):
```typescript
const AffiliateLandingPage = lazy(() =>
  import('@pages/public/AffiliateLandingPage').then(m => ({ default: m.AffiliateLandingPage }))
);
```

Add route inside the `publicRoutes` export, within the `<Route element={<MarketplaceLayout />}>` group (before the closing `</Route>`):
```tsx
<Route path="/afiliados" element={<Suspense fallback={<PageFallback />}><AffiliateLandingPage /></Suspense>} />
```

- [ ] **Step 3: Add "Afiliado" link to Header dropdown**

In `src/components/layout/Header/Header.tsx`:

Find the profile dropdown menu items (where `handleNavigateToOrders`, `handleNavigateToSupport` etc. are defined). Add a handler:
```typescript
const handleNavigateToAffiliate = () => navigate('/user/affiliate/signup');
```

And add a menu item in the dropdown (after the Guide/Suporte link):
```tsx
<button onClick={handleNavigateToAffiliate}>
  Programa de Afiliados
</button>
```

Follow the exact same pattern (className, styling) as the existing dropdown menu items.

- [ ] **Step 4: Verify build**

Run: `npm run build`
Expected: Build succeeds

- [ ] **Step 5: Commit**

```bash
git add src/app/routes/user.routes.tsx src/app/routes/public.routes.tsx src/components/layout/Header/Header.tsx
git commit -m "feat(referral): add affiliate routes and Header navigation link"
```
