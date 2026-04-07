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
      if (!user) throw new Error('Faça login primeiro');

      const normalizedCode = code.trim().toUpperCase();
      if (!normalizedCode) throw new Error('Informe o código de indicação');

      const { data: refCode } = await supabase
        .from('referral_codes')
        .select('affiliate_id')
        .eq('code', normalizedCode)
        .eq('is_active', true)
        .maybeSingle();

      if (!refCode) throw new Error('Código de indicação inválido ou não encontrado');

      const { data: affiliate } = await supabase
        .from('affiliate_profiles')
        .select('id, user_id, status')
        .eq('id', refCode.affiliate_id)
        .maybeSingle();

      if (!affiliate || affiliate.status !== 'approved') {
        throw new Error('Este código de indicação não está disponível no momento');
      }

      if (affiliate.user_id === user.id) {
        throw new Error('Você não pode usar o seu próprio código de indicação');
      }

      const { data: currentUser } = await supabase
        .from('users')
        .select('referred_by')
        .eq('id', user.id)
        .single();

      if (currentUser?.referred_by) {
        throw new Error('Você já está vinculado a um afiliado');
      }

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
