/**
 * useAdminAffiliates — Admin hook for managing affiliate profiles.
 * Lists all affiliates, approve/reject/suspend, set custom rates.
 * On approval, creates the referral_codes row so the code works in checkout.
 */

import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@lib/supabase';

export interface AdminAffiliate {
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
  user_name: string | null;
  user_email: string | null;
  tier_name: string | null;
}

const QUERY_KEY = 'admin-affiliates';

export function useAdminAffiliates(statusFilter = 'all') {
  const queryClient = useQueryClient();

  const { data, isLoading, error } = useQuery({
    queryKey: [QUERY_KEY, statusFilter],
    queryFn: async () => {
      // Buscar affiliate_profiles com tier (sem join de users — FK aponta para auth.users, não public.users)
      let query = supabase
        .from('affiliate_profiles')
        .select(`
          *,
          affiliate_tiers(name)
        `)
        .order('created_at', { ascending: false });

      if (statusFilter !== 'all') {
        query = query.eq('status', statusFilter);
      }

      const { data, error } = await query;
      if (error) throw error;
      if (!data?.length) return [] as AdminAffiliate[];

      // Buscar dados de public.users separadamente (evita problema de FK → auth.users)
      const userIds = [...new Set(data.map((a: { user_id: string }) => a.user_id))];
      const { data: usersData } = await supabase
        .from('users')
        .select('id, first_name, email')
        .in('id', userIds);

      const usersMap = new Map(
        (usersData || []).map((u: { id: string; first_name: string | null; email: string | null }) => [u.id, u])
      );

      interface AffiliateRow {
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
        affiliate_tiers: { name: string } | null;
      }

      return (data as AffiliateRow[]).map((a) => {
        const user = usersMap.get(a.user_id);
        return {
          id: a.id,
          user_id: a.user_id,
          type: a.type,
          status: a.status,
          tier_id: a.tier_id,
          custom_commission_rate: a.custom_commission_rate,
          custom_discount_rate: a.custom_discount_rate,
          pix_key: a.pix_key,
          referral_code: a.referral_code,
          total_sales_count: a.total_sales_count,
          total_sales_amount: a.total_sales_amount,
          balance: a.balance,
          pending_balance: a.pending_balance,
          created_at: a.created_at,
          approved_at: a.approved_at,
          user_name: user?.first_name ?? null,
          user_email: user?.email ?? null,
          tier_name: a.affiliate_tiers?.name ?? null,
        };
      }) as AdminAffiliate[];
    },
    staleTime: 30_000,
  });

  // Approve affiliate — also creates referral_codes row
  const approveMutation = useMutation({
    mutationFn: async ({
      affiliateId,
      customCode,
      customCommissionRate,
      customDiscountRate,
    }: {
      affiliateId: string;
      customCode?: string;
      customCommissionRate?: number | null;
      customDiscountRate?: number | null;
    }) => {
      // Fetch affiliate to get code and tier
      const { data: affiliate, error: fetchErr } = await supabase
        .from('affiliate_profiles')
        .select('referral_code, tier_id, type')
        .eq('id', affiliateId)
        .single();

      if (fetchErr || !affiliate) throw new Error('Afiliado nao encontrado');

      const code = customCode?.trim().toUpperCase() || affiliate.referral_code;

      // Update profile: status=approved, optional custom rates and code
      const updateFields: Record<string, unknown> = {
        status: 'approved',
        approved_at: new Date().toISOString(),
      };

      if (customCode) updateFields.referral_code = code;
      if (customCommissionRate !== undefined) updateFields.custom_commission_rate = customCommissionRate;
      if (customDiscountRate !== undefined) updateFields.custom_discount_rate = customDiscountRate;

      const { error: updateErr } = await supabase
        .from('affiliate_profiles')
        .update(updateFields)
        .eq('id', affiliateId);

      if (updateErr) throw updateErr;

      // Determine buyer discount for referral_codes row
      let buyerDiscount = 5; // default
      if (customDiscountRate !== undefined && customDiscountRate !== null) {
        buyerDiscount = customDiscountRate;
      } else if (affiliate.tier_id) {
        const { data: tier } = await supabase
          .from('affiliate_tiers')
          .select('buyer_discount_percent')
          .eq('id', affiliate.tier_id)
          .single();
        if (tier) buyerDiscount = Number(tier.buyer_discount_percent);
      }

      // Referrer type gets fixed 10% discount
      if (affiliate.type === 'referrer') buyerDiscount = 10;

      // Create referral_codes row (upsert to handle re-approval)
      const { error: codeErr } = await supabase
        .from('referral_codes')
        .upsert(
          {
            affiliate_id: affiliateId,
            code: code,
            discount_type: 'percentage',
            discount_value: buyerDiscount,
            is_active: true,
          },
          { onConflict: 'code' }
        );

      if (codeErr) throw codeErr;
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: [QUERY_KEY] }),
  });

  // Reject affiliate
  const rejectMutation = useMutation({
    mutationFn: async ({ affiliateId }: { affiliateId: string }) => {
      const { error } = await supabase
        .from('affiliate_profiles')
        .update({ status: 'rejected' })
        .eq('id', affiliateId);
      if (error) throw error;
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: [QUERY_KEY] }),
  });

  // Suspend affiliate — also deactivates referral code
  const suspendMutation = useMutation({
    mutationFn: async ({ affiliateId }: { affiliateId: string }) => {
      const { error } = await supabase
        .from('affiliate_profiles')
        .update({ status: 'suspended' })
        .eq('id', affiliateId);
      if (error) throw error;

      // Deactivate their referral code
      await supabase
        .from('referral_codes')
        .update({ is_active: false })
        .eq('affiliate_id', affiliateId);
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: [QUERY_KEY] }),
  });

  return {
    affiliates: data || [],
    isLoading,
    error,
    approve: approveMutation.mutateAsync,
    isApproving: approveMutation.isPending,
    reject: rejectMutation.mutateAsync,
    isRejecting: rejectMutation.isPending,
    suspend: suspendMutation.mutateAsync,
    isSuspending: suspendMutation.isPending,
  };
}
