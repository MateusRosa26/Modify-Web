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
      const { data: userData, error: userErr } = await supabase
        .from('users')
        .select('referral_code, referral_count')
        .eq('id', user!.id)
        .single();

      if (userErr || !userData) throw new Error('Erro ao carregar dados de indicacao');

      // Check if user is an approved affiliate (exclusive programs)
      const { data: affiliate } = await supabase
        .from('affiliate_profiles')
        .select('id, status')
        .eq('user_id', user!.id)
        .eq('status', 'approved')
        .maybeSingle();

      const isAffiliate = !!affiliate;

      // Fetch milestones
      const { data: allMilestones } = await supabase
        .from('referral_milestones')
        .select('id, required_referrals, reward_discount_percent')
        .order('sort_order', { ascending: true });

      // Fetch earned rewards with coupon info
      const { data: rewards } = await supabase
        .from('user_milestone_rewards')
        .select('milestone_id, coupon_id, coupons(code, valid_until, current_uses, max_uses)')
        .eq('user_id', user!.id);

      interface RewardRow {
        milestone_id: string;
        coupon_id: string;
        coupons: { code: string; valid_until: string | null; current_uses: number; max_uses: number } | null;
      }

      const rewardMap = new Map(
        ((rewards || []) as unknown as RewardRow[]).map((r) => [r.milestone_id, r])
      );

      interface MilestoneRow {
        id: string;
        required_referrals: number;
        reward_discount_percent: number;
      }

      const milestones: MilestoneProgress[] = ((allMilestones || []) as MilestoneRow[]).map((m) => {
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
