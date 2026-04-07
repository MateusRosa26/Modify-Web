/**
 * useReferralProgress — Hook for client referrers.
 * Fetches referrer profile, counts converted referrals,
 * lists milestones and earned rewards with coupon codes.
 */

import { useQuery } from '@tanstack/react-query';
import { supabase } from '@lib/supabase';
import { useAffiliateProfile } from './use-affiliate-profile';

export interface MilestoneProgress {
  id: string;
  required_referrals: number;
  reward_discount_percent: number;
  reached: boolean;
  coupon_code: string | null;
  coupon_valid_until: string | null;
}

export interface ReferralProgressData {
  referralCode: string;
  totalReferrals: number;
  milestones: MilestoneProgress[];
}

export function useReferralProgress() {
  const { profile, isLoading: profileLoading } = useAffiliateProfile();

  const isReferrer = profile?.type === 'referrer' && profile?.status === 'approved';

  const { data, isLoading: dataLoading } = useQuery({
    queryKey: ['referral-progress', profile?.id],
    queryFn: async () => {
      if (!profile) return null;

      // Count converted referrals (non-cancelled commissions)
      const { count: referralCount } = await supabase
        .from('affiliate_commissions')
        .select('id', { count: 'exact', head: true })
        .eq('affiliate_id', profile.id)
        .neq('status', 'cancelled');

      const totalReferrals = referralCount || 0;

      // Fetch all milestones
      const { data: milestones } = await supabase
        .from('referral_milestones')
        .select('id, required_referrals, reward_discount_percent')
        .order('sort_order');

      // Fetch earned rewards with coupon info
      const { data: rewards } = await supabase
        .from('referral_milestone_rewards')
        .select(`
          milestone_id,
          coupons!inner(code, valid_until)
        `)
        .eq('affiliate_id', profile.id);

      const rewardMap = new Map<string, { code: string; valid_until: string | null }>();
      for (const raw of (rewards || []) as unknown[]) {
        const r = raw as Record<string, unknown>;
        const coupons = r.coupons as Record<string, unknown> | null;
        if (coupons) {
          rewardMap.set(r.milestone_id as string, {
            code: coupons.code as string,
            valid_until: (coupons.valid_until as string) ?? null,
          });
        }
      }

      const milestoneProgress: MilestoneProgress[] = (milestones || []).map((m) => {
        const reward = rewardMap.get(m.id);
        return {
          id: m.id,
          required_referrals: m.required_referrals,
          reward_discount_percent: m.reward_discount_percent,
          reached: totalReferrals >= m.required_referrals,
          coupon_code: reward?.code ?? null,
          coupon_valid_until: reward?.valid_until ?? null,
        };
      });

      return {
        referralCode: profile.referral_code,
        totalReferrals,
        milestones: milestoneProgress,
      } as ReferralProgressData;
    },
    enabled: !!profile?.id && isReferrer,
    staleTime: 60_000,
  });

  return {
    progress: data ?? null,
    isLoading: profileLoading || dataLoading,
    isReferrer,
    profile,
  };
}
