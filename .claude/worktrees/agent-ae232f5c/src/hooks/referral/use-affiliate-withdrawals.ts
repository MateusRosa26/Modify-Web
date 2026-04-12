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
    onSuccess: (withdrawalId) => {
      queryClient.invalidateQueries({ queryKey: ['affiliate-withdrawals'] });
      queryClient.invalidateQueries({ queryKey: ['affiliate-profile'] });

      // Notify admins (fire-and-forget, non-blocking)
      if (withdrawalId) {
        supabase.functions.invoke('notify-admin-withdrawal', {
          body: { withdrawalId },
        }).catch((err) => console.error('[Withdrawal] Admin notification failed:', err));
      }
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
