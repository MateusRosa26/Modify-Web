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
