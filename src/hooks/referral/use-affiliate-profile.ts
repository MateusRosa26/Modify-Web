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
  custom_discount_rate: number | null;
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
  buyer_discount_percent: number;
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
    mutationFn: async ({ pixKey }: { pixKey?: string } = {}) => {
      if (!user) throw new Error('Usuário não autenticado');

      // Get user name for code generation
      const { data: userData } = await supabase
        .from('users')
        .select('first_name')
        .eq('id', user.id)
        .single();

      const code = await generateAffiliateCode(userData?.first_name || '');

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
          pix_key: pixKey || null,
          referral_code: code,
        })
        .select()
        .single();

      if (error) throw error;
      // Note: referral_codes row (with discount config) is created when admin approves the affiliate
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
