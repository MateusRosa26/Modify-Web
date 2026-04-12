# Affiliate Dashboard — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build the affiliate dashboard (stats, commissions, share link) and settings page (PIX, withdrawals, tier progress) so approved affiliates can manage their program from `/user/affiliate` and `/user/affiliate/settings`.

**Architecture:** Two new pages under `/user/affiliate/*` using existing `UserProtectedRoute` + `UserLayout`. Three new hooks handle data fetching: `useAffiliateCommissions`, `useAffiliateWithdrawals`, `useAffiliateDashboardStats`. A new migration adds the `request_affiliate_withdrawal` RPC (SECURITY DEFINER) to atomically debit balance. Reuses existing `useAffiliateProfile` for profile/tier data. Header navigation dynamically routes approved affiliates to the dashboard.

**Tech Stack:** React 19, TypeScript, Tailwind CSS, Supabase JS, React Query, React Router

**Spec:** `docs/superpowers/specs/2026-04-02-affiliate-dashboard-design.md`

---

### Task 1: Migration — RPC `request_affiliate_withdrawal`

**Files:**
- Create: `supabase/migrations/20260403100000_affiliate_withdrawal_rpc.sql`

- [ ] **Step 1: Create migration file**

```sql
-- =====================================================
-- RPC: request_affiliate_withdrawal
-- Atomically creates withdrawal and debits balance.
-- Runs as SECURITY DEFINER to bypass the
-- protect_affiliate_profile_columns trigger.
-- =====================================================

CREATE OR REPLACE FUNCTION request_affiliate_withdrawal(
  p_amount NUMERIC,
  p_pix_key TEXT
)
RETURNS UUID
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  v_affiliate_id UUID;
  v_balance NUMERIC;
  v_withdrawal_id UUID;
BEGIN
  -- Get affiliate profile for current user
  SELECT id, balance INTO v_affiliate_id, v_balance
  FROM affiliate_profiles
  WHERE user_id = auth.uid()
    AND status = 'approved';

  IF v_affiliate_id IS NULL THEN
    RAISE EXCEPTION 'Perfil de afiliado nao encontrado ou nao aprovado';
  END IF;

  IF p_amount < 50 THEN
    RAISE EXCEPTION 'Valor minimo para saque: R$ 50,00';
  END IF;

  IF v_balance < p_amount THEN
    RAISE EXCEPTION 'Saldo insuficiente';
  END IF;

  IF p_pix_key IS NULL OR p_pix_key = '' THEN
    RAISE EXCEPTION 'Chave PIX nao informada';
  END IF;

  -- Create withdrawal
  INSERT INTO affiliate_withdrawals (affiliate_id, amount, pix_key, status)
  VALUES (v_affiliate_id, p_amount, p_pix_key, 'requested')
  RETURNING id INTO v_withdrawal_id;

  -- Debit balance
  UPDATE affiliate_profiles
  SET balance = balance - p_amount
  WHERE id = v_affiliate_id;

  RETURN v_withdrawal_id;
END;
$$;
```

- [ ] **Step 2: Commit**

```bash
git add supabase/migrations/20260403100000_affiliate_withdrawal_rpc.sql
git commit -m "feat(referral): add request_affiliate_withdrawal RPC"
```

---

### Task 2: Hook `useAffiliateCommissions`

**Files:**
- Create: `src/hooks/referral/use-affiliate-commissions.ts`

- [ ] **Step 1: Create the hook**

```typescript
import { useQuery } from '@tanstack/react-query';
import { supabase } from '@lib/supabase';
import { useAffiliateProfile } from './use-affiliate-profile';

export interface AffiliateCommission {
  id: string;
  order_id: string;
  order_amount: number;
  commission_percent: number;
  commission_amount: number;
  status: 'pending' | 'available' | 'paid' | 'cancelled';
  quarantine_until: string;
  created_at: string;
  order_number: string | null;
}

interface UseAffiliateCommissionsOptions {
  limit?: number;
}

export function useAffiliateCommissions({ limit = 10 }: UseAffiliateCommissionsOptions = {}) {
  const { profile } = useAffiliateProfile();

  const { data, isLoading, error } = useQuery({
    queryKey: ['affiliate-commissions', profile?.id, limit],
    queryFn: async () => {
      const { data: commissions, error } = await supabase
        .from('affiliate_commissions')
        .select(`
          id,
          order_id,
          order_amount,
          commission_percent,
          commission_amount,
          status,
          quarantine_until,
          created_at,
          orders!inner(order_number)
        `)
        .eq('affiliate_id', profile!.id)
        .order('created_at', { ascending: false })
        .limit(limit);

      if (error) throw error;

      return (commissions || []).map((c: any) => ({
        id: c.id,
        order_id: c.order_id,
        order_amount: c.order_amount,
        commission_percent: c.commission_percent,
        commission_amount: c.commission_amount,
        status: c.status,
        quarantine_until: c.quarantine_until,
        created_at: c.created_at,
        order_number: c.orders?.order_number ?? null,
      })) as AffiliateCommission[];
    },
    enabled: !!profile?.id,
    staleTime: 30_000,
  });

  return {
    commissions: data || [],
    isLoading,
    error,
  };
}
```

- [ ] **Step 2: Verify TypeScript**

Run: `npx tsc --noEmit`
Expected: No errors

- [ ] **Step 3: Commit**

```bash
git add src/hooks/referral/use-affiliate-commissions.ts
git commit -m "feat(referral): add useAffiliateCommissions hook"
```

---

### Task 3: Hook `useAffiliateWithdrawals`

**Files:**
- Create: `src/hooks/referral/use-affiliate-withdrawals.ts`

- [ ] **Step 1: Create the hook**

```typescript
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@lib/supabase';
import { useAffiliateProfile } from './use-affiliate-profile';

export interface AffiliateWithdrawal {
  id: string;
  amount: number;
  pix_key: string;
  status: 'requested' | 'approved' | 'paid' | 'rejected';
  rejection_reason: string | null;
  requested_at: string;
  processed_at: string | null;
}

export function useAffiliateWithdrawals() {
  const { profile } = useAffiliateProfile();
  const queryClient = useQueryClient();

  const { data, isLoading, error } = useQuery({
    queryKey: ['affiliate-withdrawals', profile?.id],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('affiliate_withdrawals')
        .select('id, amount, pix_key, status, rejection_reason, requested_at, processed_at')
        .eq('affiliate_id', profile!.id)
        .order('requested_at', { ascending: false });

      if (error) throw error;
      return (data || []) as AffiliateWithdrawal[];
    },
    enabled: !!profile?.id,
    staleTime: 30_000,
  });

  const requestMutation = useMutation({
    mutationFn: async ({ amount, pixKey }: { amount: number; pixKey: string }) => {
      const { data, error } = await supabase.rpc('request_affiliate_withdrawal', {
        p_amount: amount,
        p_pix_key: pixKey,
      });

      if (error) throw error;
      return data as string; // withdrawal UUID
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['affiliate-withdrawals'] });
      queryClient.invalidateQueries({ queryKey: ['affiliate-profile'] });
    },
  });

  return {
    withdrawals: data || [],
    isLoading,
    error,
    requestWithdrawal: requestMutation.mutateAsync,
    isRequesting: requestMutation.isPending,
    requestError: requestMutation.error,
  };
}
```

- [ ] **Step 2: Verify TypeScript**

Run: `npx tsc --noEmit`
Expected: No errors

- [ ] **Step 3: Commit**

```bash
git add src/hooks/referral/use-affiliate-withdrawals.ts
git commit -m "feat(referral): add useAffiliateWithdrawals hook with withdrawal RPC"
```

---

### Task 4: Hook `useAffiliateDashboardStats`

**Files:**
- Create: `src/hooks/referral/use-affiliate-dashboard-stats.ts`

- [ ] **Step 1: Create the hook**

```typescript
import { useQuery } from '@tanstack/react-query';
import { supabase } from '@lib/supabase';
import { useAffiliateProfile } from './use-affiliate-profile';

export interface AffiliateDashboardStats {
  balance: number;
  pendingBalance: number;
  monthlySales: number;
  tierName: string | null;
  commissionPercent: number | null;
  nextTierName: string | null;
  nextTierMinSales: number | null;
  totalSalesCount: number;
}

export function useAffiliateDashboardStats(): {
  stats: AffiliateDashboardStats | null;
  isLoading: boolean;
} {
  const { profile, tiers, commissionRate } = useAffiliateProfile();

  const currentTier = tiers.find(t => t.id === profile?.tier_id);
  const sortedTiers = [...tiers].sort((a, b) => a.sort_order - b.sort_order);
  const currentTierIndex = sortedTiers.findIndex(t => t.id === profile?.tier_id);
  const nextTier = currentTierIndex >= 0 && currentTierIndex < sortedTiers.length - 1
    ? sortedTiers[currentTierIndex + 1]
    : null;

  // Count commissions created this month
  const { data: monthlySales, isLoading: isLoadingMonthly } = useQuery({
    queryKey: ['affiliate-monthly-sales', profile?.id],
    queryFn: async () => {
      const now = new Date();
      const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1).toISOString();

      const { count, error } = await supabase
        .from('affiliate_commissions')
        .select('id', { count: 'exact', head: true })
        .eq('affiliate_id', profile!.id)
        .gte('created_at', startOfMonth);

      if (error) throw error;
      return count || 0;
    },
    enabled: !!profile?.id,
    staleTime: 60_000,
  });

  if (!profile) return { stats: null, isLoading: true };

  return {
    stats: {
      balance: profile.balance,
      pendingBalance: profile.pending_balance,
      monthlySales: monthlySales ?? 0,
      tierName: currentTier?.name ?? null,
      commissionPercent: commissionRate,
      nextTierName: nextTier?.name ?? null,
      nextTierMinSales: nextTier?.min_sales_count ?? null,
      totalSalesCount: profile.total_sales_count,
    },
    isLoading: isLoadingMonthly,
  };
}
```

- [ ] **Step 2: Verify TypeScript**

Run: `npx tsc --noEmit`
Expected: No errors

- [ ] **Step 3: Commit**

```bash
git add src/hooks/referral/use-affiliate-dashboard-stats.ts
git commit -m "feat(referral): add useAffiliateDashboardStats hook"
```

---

### Task 5: `AffiliateDashboardPage`

**Files:**
- Create: `src/pages/user/affiliate/AffiliateDashboardPage.tsx`

- [ ] **Step 1: Create the dashboard page**

This page shows: stats cards (balance, pending, monthly sales, tier), referral code/link sharing, and recent commissions table.

```tsx
import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAffiliateProfile } from '@hooks/referral/use-affiliate-profile';
import { useAffiliateDashboardStats } from '@hooks/referral/use-affiliate-dashboard-stats';
import { useAffiliateCommissions, type AffiliateCommission } from '@hooks/referral/use-affiliate-commissions';
import { BASE_URL } from '@config/seo';

const formatCurrency = (value: number) =>
  new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(value);

const formatDate = (dateStr: string) =>
  new Date(dateStr).toLocaleDateString('pt-BR');

const commissionStatusConfig: Record<string, { label: string; bg: string; text: string }> = {
  pending: { label: 'Pendente', bg: '#fef3c7', text: '#92400e' },
  available: { label: 'Disponivel', bg: '#d1fae5', text: '#065f46' },
  paid: { label: 'Pago', bg: '#dbeafe', text: '#1e40af' },
  cancelled: { label: 'Cancelado', bg: '#fee2e2', text: '#991b1b' },
};

export const AffiliateDashboardPage: React.FC = () => {
  const navigate = useNavigate();
  const { profile, isLoading: isLoadingProfile, isApproved } = useAffiliateProfile();
  const { stats } = useAffiliateDashboardStats();
  const { commissions, isLoading: isLoadingCommissions } = useAffiliateCommissions({ limit: 10 });
  const [copied, setCopied] = useState<'code' | 'link' | null>(null);

  // Redirect to signup if not an approved affiliate
  if (!isLoadingProfile && (!profile || !isApproved)) {
    navigate('/user/affiliate/signup', { replace: true });
    return null;
  }

  if (isLoadingProfile || !profile || !stats) {
    return (
      <div className="p-8 text-center text-gray-500">Carregando...</div>
    );
  }

  const referralLink = `${BASE_URL}?ref=${profile.referral_code}`;

  const handleCopy = async (text: string, type: 'code' | 'link') => {
    await navigator.clipboard.writeText(text);
    setCopied(type);
    setTimeout(() => setCopied(null), 2000);
  };

  const handleShare = async () => {
    if (navigator.share) {
      await navigator.share({
        title: 'Modify — Moda Independente',
        text: `Use meu codigo ${profile.referral_code} e ganhe desconto na Modify!`,
        url: referralLink,
      });
    } else {
      handleCopy(referralLink, 'link');
    }
  };

  return (
    <div className="max-w-4xl mx-auto p-4 sm:p-6">
      <div className="flex items-center justify-between mb-6">
        <h1 className="text-xl sm:text-2xl font-semibold text-gray-900">Painel do Afiliado</h1>
        <button
          onClick={() => navigate('/user/affiliate/settings')}
          className="text-sm text-[#e6a57e] hover:underline font-medium"
        >
          Configuracoes
        </button>
      </div>

      {/* Stats Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4 mb-6">
        <div className="bg-white rounded-xl border border-gray-200 p-4">
          <p className="text-xs text-gray-500 mb-1">Saldo disponivel</p>
          <p className="text-lg sm:text-xl font-bold text-green-600">{formatCurrency(stats.balance)}</p>
        </div>
        <div className="bg-white rounded-xl border border-gray-200 p-4">
          <p className="text-xs text-gray-500 mb-1">Saldo pendente</p>
          <p className="text-lg sm:text-xl font-bold text-[#e6a57e]">{formatCurrency(stats.pendingBalance)}</p>
        </div>
        <div className="bg-white rounded-xl border border-gray-200 p-4">
          <p className="text-xs text-gray-500 mb-1">Vendas este mes</p>
          <p className="text-lg sm:text-xl font-bold text-gray-900">{stats.monthlySales}</p>
        </div>
        <div className="bg-white rounded-xl border border-gray-200 p-4">
          <p className="text-xs text-gray-500 mb-1">Seu tier</p>
          <p className="text-lg sm:text-xl font-bold text-[#e6a57e]">
            {stats.tierName ?? 'N/A'}
            {stats.commissionPercent != null && (
              <span className="text-sm font-normal text-gray-500 ml-1">({stats.commissionPercent}%)</span>
            )}
          </p>
        </div>
      </div>

      {/* Referral Code / Share Card */}
      <div className="bg-white rounded-xl border border-gray-200 p-4 sm:p-6 mb-6">
        <h2 className="text-sm font-semibold text-gray-700 mb-3">Seu codigo e link</h2>
        <div className="flex flex-col sm:flex-row sm:items-center gap-3">
          <div className="flex-1">
            <p className="text-2xl font-mono font-bold text-gray-900 tracking-wider">
              {profile.referral_code}
            </p>
            <p className="text-xs text-gray-400 mt-1 break-all">{referralLink}</p>
          </div>
          <div className="flex gap-2">
            <button
              onClick={() => handleCopy(profile.referral_code, 'code')}
              className="px-4 py-2 text-sm font-medium rounded-lg border border-gray-300 hover:bg-gray-50 transition-colors"
            >
              {copied === 'code' ? 'Copiado!' : 'Copiar codigo'}
            </button>
            <button
              onClick={handleShare}
              className="px-4 py-2 text-sm font-medium rounded-lg bg-[#e6a57e] text-white hover:bg-[#d4946d] transition-colors"
            >
              {copied === 'link' ? 'Copiado!' : 'Compartilhar'}
            </button>
          </div>
        </div>
      </div>

      {/* Recent Commissions Table */}
      <div className="bg-white rounded-xl border border-gray-200">
        <div className="p-4 sm:p-6 border-b border-gray-100">
          <h2 className="text-sm font-semibold text-gray-700">Vendas recentes</h2>
        </div>

        {isLoadingCommissions ? (
          <div className="p-8 text-center text-gray-400">Carregando...</div>
        ) : commissions.length === 0 ? (
          <div className="p-8 text-center text-gray-400">
            Nenhuma venda registrada ainda.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="text-left text-xs text-gray-500 border-b border-gray-100">
                  <th className="px-4 sm:px-6 py-3 font-medium">Pedido</th>
                  <th className="px-4 sm:px-6 py-3 font-medium">Data</th>
                  <th className="px-4 sm:px-6 py-3 font-medium">Valor base</th>
                  <th className="px-4 sm:px-6 py-3 font-medium">Comissao</th>
                  <th className="px-4 sm:px-6 py-3 font-medium">Status</th>
                </tr>
              </thead>
              <tbody>
                {commissions.map((c: AffiliateCommission) => {
                  const statusConf = commissionStatusConfig[c.status];
                  return (
                    <tr key={c.id} className="border-b border-gray-50 last:border-b-0">
                      <td className="px-4 sm:px-6 py-3 font-medium text-gray-900">
                        #{c.order_number ?? c.order_id.slice(0, 8)}
                      </td>
                      <td className="px-4 sm:px-6 py-3 text-gray-600">{formatDate(c.created_at)}</td>
                      <td className="px-4 sm:px-6 py-3 text-gray-600">{formatCurrency(c.order_amount)}</td>
                      <td className="px-4 sm:px-6 py-3 font-medium text-gray-900">{formatCurrency(c.commission_amount)}</td>
                      <td className="px-4 sm:px-6 py-3">
                        <span
                          className="inline-block px-2 py-0.5 rounded-full text-xs font-medium"
                          style={{ backgroundColor: statusConf.bg, color: statusConf.text }}
                        >
                          {statusConf.label}
                        </span>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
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
git add src/pages/user/affiliate/AffiliateDashboardPage.tsx
git commit -m "feat(referral): add AffiliateDashboardPage with stats, share card, and commissions"
```

---

### Task 6: `AffiliateSettingsPage`

**Files:**
- Create: `src/pages/user/affiliate/AffiliateSettingsPage.tsx`

- [ ] **Step 1: Create the settings page**

This page shows: PIX key editor, withdrawal section (request + history), and tier progress.

```tsx
import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAffiliateProfile } from '@hooks/referral/use-affiliate-profile';
import { useAffiliateDashboardStats } from '@hooks/referral/use-affiliate-dashboard-stats';
import { useAffiliateWithdrawals, type AffiliateWithdrawal } from '@hooks/referral/use-affiliate-withdrawals';

const formatCurrency = (value: number) =>
  new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(value);

const formatDate = (dateStr: string) =>
  new Date(dateStr).toLocaleDateString('pt-BR');

const withdrawalStatusConfig: Record<string, { label: string; bg: string; text: string }> = {
  requested: { label: 'Solicitado', bg: '#fef3c7', text: '#92400e' },
  approved: { label: 'Aprovado', bg: '#dbeafe', text: '#1e40af' },
  paid: { label: 'Pago', bg: '#d1fae5', text: '#065f46' },
  rejected: { label: 'Rejeitado', bg: '#fee2e2', text: '#991b1b' },
};

export const AffiliateSettingsPage: React.FC = () => {
  const navigate = useNavigate();
  const { profile, isLoading: isLoadingProfile, isApproved, updatePixKey, isUpdatingPixKey } = useAffiliateProfile();
  const { stats } = useAffiliateDashboardStats();
  const { withdrawals, isLoading: isLoadingWithdrawals, requestWithdrawal, isRequesting, requestError } = useAffiliateWithdrawals();

  const [pixKey, setPixKey] = useState('');
  const [pixSaved, setPixSaved] = useState(false);
  const [pixError, setPixError] = useState('');

  // Withdrawal modal state
  const [showWithdrawalModal, setShowWithdrawalModal] = useState(false);
  const [withdrawalAmount, setWithdrawalAmount] = useState('');
  const [withdrawalError, setWithdrawalError] = useState('');

  useEffect(() => {
    if (profile?.pix_key) {
      setPixKey(profile.pix_key);
    }
  }, [profile?.pix_key]);

  // Redirect if not approved
  if (!isLoadingProfile && (!profile || !isApproved)) {
    navigate('/user/affiliate/signup', { replace: true });
    return null;
  }

  if (isLoadingProfile || !profile || !stats) {
    return <div className="p-8 text-center text-gray-500">Carregando...</div>;
  }

  const handleSavePixKey = async () => {
    setPixError('');
    setPixSaved(false);
    const trimmed = pixKey.trim();
    if (!trimmed) {
      setPixError('Informe sua chave PIX');
      return;
    }
    try {
      await updatePixKey({ pixKey: trimmed });
      setPixSaved(true);
      setTimeout(() => setPixSaved(false), 3000);
    } catch (err) {
      setPixError(err instanceof Error ? err.message : 'Erro ao salvar');
    }
  };

  const handleRequestWithdrawal = async () => {
    setWithdrawalError('');
    const amount = parseFloat(withdrawalAmount.replace(',', '.'));

    if (isNaN(amount) || amount < 50) {
      setWithdrawalError('Valor minimo: R$ 50,00');
      return;
    }
    if (amount > stats.balance) {
      setWithdrawalError('Saldo insuficiente');
      return;
    }
    if (!profile.pix_key) {
      setWithdrawalError('Cadastre sua chave PIX primeiro');
      return;
    }

    try {
      await requestWithdrawal({ amount, pixKey: profile.pix_key });
      setShowWithdrawalModal(false);
      setWithdrawalAmount('');
    } catch (err) {
      setWithdrawalError(err instanceof Error ? err.message : 'Erro ao solicitar saque');
    }
  };

  // Tier progress
  const progressPercent = stats.nextTierMinSales
    ? Math.min(100, Math.round((stats.totalSalesCount / stats.nextTierMinSales) * 100))
    : 100;

  return (
    <div className="max-w-3xl mx-auto p-4 sm:p-6">
      <div className="flex items-center justify-between mb-6">
        <h1 className="text-xl sm:text-2xl font-semibold text-gray-900">Configuracoes</h1>
        <button
          onClick={() => navigate('/user/affiliate')}
          className="text-sm text-[#e6a57e] hover:underline font-medium"
        >
          Voltar ao painel
        </button>
      </div>

      {/* PIX Key Section */}
      <div className="bg-white rounded-xl border border-gray-200 p-4 sm:p-6 mb-6">
        <h2 className="text-sm font-semibold text-gray-700 mb-3">Chave PIX</h2>
        <div className="flex flex-col sm:flex-row gap-3">
          <input
            type="text"
            value={pixKey}
            onChange={(e) => setPixKey(e.target.value)}
            placeholder="CPF, email, telefone ou chave aleatoria"
            className="flex-1 px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-[#e6a57e]/50 focus:border-[#e6a57e]"
          />
          <button
            onClick={handleSavePixKey}
            disabled={isUpdatingPixKey}
            className="px-4 py-2 text-sm font-medium rounded-lg bg-[#e6a57e] text-white hover:bg-[#d4946d] disabled:bg-gray-300 disabled:cursor-not-allowed transition-colors"
          >
            {isUpdatingPixKey ? 'Salvando...' : pixSaved ? 'Salvo!' : 'Salvar'}
          </button>
        </div>
        {pixError && <p className="text-red-600 text-xs mt-2">{pixError}</p>}
      </div>

      {/* Withdrawals Section */}
      <div className="bg-white rounded-xl border border-gray-200 p-4 sm:p-6 mb-6">
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-sm font-semibold text-gray-700">Saques</h2>
          <div className="text-right">
            <p className="text-xs text-gray-500">Saldo disponivel</p>
            <p className="text-lg font-bold text-green-600">{formatCurrency(stats.balance)}</p>
          </div>
        </div>

        <button
          onClick={() => {
            setWithdrawalAmount(stats.balance.toFixed(2).replace('.', ','));
            setWithdrawalError('');
            setShowWithdrawalModal(true);
          }}
          disabled={stats.balance < 50}
          className="w-full sm:w-auto px-4 py-2 text-sm font-medium rounded-lg bg-green-600 text-white hover:bg-green-700 disabled:bg-gray-300 disabled:cursor-not-allowed transition-colors mb-4"
        >
          {stats.balance < 50 ? `Minimo para saque: R$ 50,00` : 'Solicitar saque'}
        </button>

        {/* Withdrawal Modal */}
        {showWithdrawalModal && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
            <div className="bg-white rounded-xl p-6 w-full max-w-sm">
              <h3 className="text-lg font-semibold text-gray-900 mb-4">Solicitar saque</h3>

              <div className="mb-4">
                <label className="block text-sm font-medium text-gray-700 mb-1">Valor (R$)</label>
                <input
                  type="text"
                  value={withdrawalAmount}
                  onChange={(e) => setWithdrawalAmount(e.target.value)}
                  placeholder="0,00"
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-[#e6a57e]/50 focus:border-[#e6a57e]"
                />
              </div>

              <div className="mb-4">
                <label className="block text-sm font-medium text-gray-700 mb-1">Chave PIX</label>
                <p className="text-sm text-gray-600 bg-gray-50 px-3 py-2 rounded-lg">{profile.pix_key || 'Nao informada'}</p>
              </div>

              {withdrawalError && <p className="text-red-600 text-xs mb-3">{withdrawalError}</p>}
              {requestError && <p className="text-red-600 text-xs mb-3">{requestError instanceof Error ? requestError.message : 'Erro'}</p>}

              <div className="flex gap-3">
                <button
                  onClick={() => setShowWithdrawalModal(false)}
                  className="flex-1 px-4 py-2 text-sm font-medium rounded-lg border border-gray-300 hover:bg-gray-50 transition-colors"
                >
                  Cancelar
                </button>
                <button
                  onClick={handleRequestWithdrawal}
                  disabled={isRequesting}
                  className="flex-1 px-4 py-2 text-sm font-medium rounded-lg bg-green-600 text-white hover:bg-green-700 disabled:bg-gray-300 disabled:cursor-not-allowed transition-colors"
                >
                  {isRequesting ? 'Enviando...' : 'Confirmar'}
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Withdrawals Table */}
        {isLoadingWithdrawals ? (
          <div className="text-center text-gray-400 py-4">Carregando...</div>
        ) : withdrawals.length === 0 ? (
          <p className="text-sm text-gray-400">Nenhum saque solicitado.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="text-left text-xs text-gray-500 border-b border-gray-100">
                  <th className="px-4 py-2 font-medium">Data</th>
                  <th className="px-4 py-2 font-medium">Valor</th>
                  <th className="px-4 py-2 font-medium">PIX</th>
                  <th className="px-4 py-2 font-medium">Status</th>
                </tr>
              </thead>
              <tbody>
                {withdrawals.map((w: AffiliateWithdrawal) => {
                  const statusConf = withdrawalStatusConfig[w.status];
                  return (
                    <tr key={w.id} className="border-b border-gray-50 last:border-b-0">
                      <td className="px-4 py-2 text-gray-600">{formatDate(w.requested_at)}</td>
                      <td className="px-4 py-2 font-medium text-gray-900">{formatCurrency(w.amount)}</td>
                      <td className="px-4 py-2 text-gray-600 text-xs">{w.pix_key}</td>
                      <td className="px-4 py-2">
                        <span
                          className="inline-block px-2 py-0.5 rounded-full text-xs font-medium"
                          style={{ backgroundColor: statusConf.bg, color: statusConf.text }}
                        >
                          {statusConf.label}
                        </span>
                        {w.status === 'rejected' && w.rejection_reason && (
                          <p className="text-xs text-red-500 mt-1">{w.rejection_reason}</p>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Tier Progress Section */}
      <div className="bg-white rounded-xl border border-gray-200 p-4 sm:p-6">
        <h2 className="text-sm font-semibold text-gray-700 mb-3">Progresso do Tier</h2>

        <div className="flex items-center gap-3 mb-3">
          <span
            className="inline-block px-3 py-1 rounded-full text-sm font-semibold text-white"
            style={{ backgroundColor: '#e6a57e' }}
          >
            {stats.tierName ?? 'N/A'} — {stats.commissionPercent ?? 0}%
          </span>
        </div>

        {stats.nextTierName ? (
          <>
            <div className="w-full h-3 bg-gray-200 rounded-full overflow-hidden mb-2">
              <div
                className="h-full rounded-full transition-all duration-500"
                style={{ width: `${progressPercent}%`, backgroundColor: '#e6a57e' }}
              />
            </div>
            <p className="text-xs text-gray-500">
              {stats.totalSalesCount}/{stats.nextTierMinSales} vendas para{' '}
              <span className="font-medium text-gray-700">{stats.nextTierName}</span>
            </p>
          </>
        ) : (
          <p className="text-xs text-gray-500">Voce esta no tier maximo!</p>
        )}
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
git add src/pages/user/affiliate/AffiliateSettingsPage.tsx
git commit -m "feat(referral): add AffiliateSettingsPage with PIX, withdrawals, and tier progress"
```

---

### Task 7: Routes and Header dynamic navigation

**Files:**
- Modify: `src/app/routes/user.routes.tsx`
- Modify: `src/components/layout/Header/Header.tsx`

- [ ] **Step 1: Add dashboard and settings routes**

In `src/app/routes/user.routes.tsx`:

Add imports at top (after the AffiliateSignupPage import):
```typescript
import { AffiliateDashboardPage } from '@pages/user/affiliate/AffiliateDashboardPage';
import { AffiliateSettingsPage } from '@pages/user/affiliate/AffiliateSettingsPage';
```

Add two new `<Route>` elements right after the existing `/user/affiliate/signup` route (inside the `UserRoutes` component AND inside the `userRoutes` JSX — both blocks need the same routes):

```tsx
<Route
  path="/user/affiliate"
  element={
    <UserProtectedRoute>
      <UserLayout>
        <AffiliateDashboardPage />
      </UserLayout>
    </UserProtectedRoute>
  }
/>
<Route
  path="/user/affiliate/settings"
  element={
    <UserProtectedRoute>
      <UserLayout>
        <AffiliateSettingsPage />
      </UserLayout>
    </UserProtectedRoute>
  }
/>
```

- [ ] **Step 2: Make Header navigate dynamically**

In `src/components/layout/Header/Header.tsx`:

Add the `useAffiliateProfile` import at the top:
```typescript
import { useAffiliateProfile } from '@hooks/referral/use-affiliate-profile';
```

Inside the Header component, add near the other hooks:
```typescript
const { isApproved: isAffiliateApproved } = useAffiliateProfile();
```

Change the `handleNavigateToAffiliate` function from:
```typescript
const handleNavigateToAffiliate = () => {
    navigate('/user/affiliate/signup');
    setIsProfileDropdownOpen(false);
  };
```
to:
```typescript
const handleNavigateToAffiliate = () => {
    navigate(isAffiliateApproved ? '/user/affiliate' : '/user/affiliate/signup');
    setIsProfileDropdownOpen(false);
  };
```

- [ ] **Step 3: Verify build**

Run: `npm run build`
Expected: Build succeeds

- [ ] **Step 4: Commit**

```bash
git add src/app/routes/user.routes.tsx src/components/layout/Header/Header.tsx
git commit -m "feat(referral): add dashboard/settings routes and dynamic Header navigation"
```
