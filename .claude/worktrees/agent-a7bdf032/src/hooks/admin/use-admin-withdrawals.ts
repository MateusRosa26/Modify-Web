/**
 * useAdminWithdrawals — Admin hook for managing affiliate withdrawal requests.
 * Lists all withdrawals, approve (mark paid) or reject (with reason, credit balance back).
 */

import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@lib/supabase';
import { useAuth } from '@contexts/AuthContext';

export interface AdminWithdrawal {
  id: string;
  affiliate_id: string;
  amount: number;
  pix_key: string;
  status: 'requested' | 'approved' | 'paid' | 'rejected';
  rejection_reason: string | null;
  requested_at: string;
  processed_at: string | null;
  user_name: string | null;
  user_email: string | null;
  referral_code: string | null;
}

const QUERY_KEY = 'admin-withdrawals';

export function useAdminWithdrawals(statusFilter = 'all') {
  const { user } = useAuth();
  const queryClient = useQueryClient();

  const { data, isLoading, error } = useQuery({
    queryKey: [QUERY_KEY, statusFilter],
    queryFn: async () => {
      let query = supabase
        .from('affiliate_withdrawals')
        .select(`
          id,
          affiliate_id,
          amount,
          pix_key,
          status,
          rejection_reason,
          requested_at,
          processed_at,
          affiliate_profiles!inner(
            referral_code,
            user_id,
            users!inner(first_name, email)
          )
        `)
        .order('requested_at', { ascending: false });

      if (statusFilter !== 'all') {
        query = query.eq('status', statusFilter);
      }

      const { data, error } = await query;
      if (error) throw error;

      return ((data || []) as unknown[]).map((raw) => {
        const w = raw as Record<string, unknown>;
        const ap = w.affiliate_profiles as Record<string, unknown> | null;
        const users = ap?.users as Record<string, unknown> | null;
        return {
          id: w.id as string,
          affiliate_id: w.affiliate_id as string,
          amount: w.amount as number,
          pix_key: w.pix_key as string,
          status: w.status as AdminWithdrawal['status'],
          rejection_reason: (w.rejection_reason as string) ?? null,
          requested_at: w.requested_at as string,
          processed_at: (w.processed_at as string) ?? null,
          user_name: (users?.first_name as string) ?? null,
          user_email: (users?.email as string) ?? null,
          referral_code: (ap?.referral_code as string) ?? null,
        };
      }) as AdminWithdrawal[];
    },
    staleTime: 30_000,
  });

  // Approve withdrawal (mark as paid)
  const approveMutation = useMutation({
    mutationFn: async ({ withdrawalId }: { withdrawalId: string }) => {
      const { error } = await supabase
        .from('affiliate_withdrawals')
        .update({
          status: 'paid',
          processed_at: new Date().toISOString(),
          processed_by: user?.id,
        })
        .eq('id', withdrawalId);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [QUERY_KEY] });
      queryClient.invalidateQueries({ queryKey: ['admin-affiliates'] });
    },
  });

  // Reject withdrawal — uses RPC to atomically reject and credit balance back
  const rejectMutation = useMutation({
    mutationFn: async ({
      withdrawalId,
      reason,
    }: {
      withdrawalId: string;
      reason: string;
    }) => {
      if (!user) throw new Error('Nao autenticado');

      const { error } = await supabase.rpc('admin_process_withdrawal_rejection', {
        p_withdrawal_id: withdrawalId,
        p_reason: reason,
        p_admin_id: user.id,
      });

      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [QUERY_KEY] });
      queryClient.invalidateQueries({ queryKey: ['admin-affiliates'] });
    },
  });

  return {
    withdrawals: data || [],
    isLoading,
    error,
    approveWithdrawal: approveMutation.mutateAsync,
    isApproving: approveMutation.isPending,
    rejectWithdrawal: rejectMutation.mutateAsync,
    isRejecting: rejectMutation.isPending,
  };
}
