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

      // referred_by now stores users.id (after referral v3 migration),
      // so look up affiliate_profiles via user_id.
      const { data: affiliate } = await supabase
        .from('affiliate_profiles')
        .select('referral_code, user_id')
        .eq('user_id', userData.referred_by)
        .maybeSingle();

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
      if (!user) throw new Error('Faça login primeiro');

      const normalizedCode = code.trim().toUpperCase();
      if (!normalizedCode) throw new Error('Informe o código de indicação');

      // Check if already bound
      const { data: currentUser } = await supabase
        .from('users')
        .select('referred_by')
        .eq('id', user.id)
        .single();

      if (currentUser?.referred_by) {
        throw new Error('Você já está vinculado a um indicador');
      }

      // Dual lookup via SECURITY DEFINER RPC to bypass RLS on users table.
      // Direct SELECT on users.referral_code is blocked for cross-user reads,
      // so we resolve through resolve_referral_code which checks both
      // users.referral_code and affiliate_profiles.referral_code (approved).
      const { data: referrerId, error: resolveError } = await supabase
        .rpc('resolve_referral_code', { _code: normalizedCode });

      if (resolveError) throw resolveError;
      if (!referrerId) throw new Error('Código de indicação inválido ou não encontrado');
      if (referrerId === user.id) throw new Error('Você não pode usar o seu próprio código de indicação');

      const { error } = await supabase
        .from('users')
        .update({ referred_by: referrerId })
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
