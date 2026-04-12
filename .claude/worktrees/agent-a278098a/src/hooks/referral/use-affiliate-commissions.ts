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

      return ((commissions || []) as unknown[]).map((raw) => {
        const c = raw as Record<string, unknown>;
        const orders = c.orders as Record<string, unknown> | null;
        return {
          id: c.id as string,
          order_id: c.order_id as string,
          order_amount: c.order_amount as number,
          commission_percent: c.commission_percent as number,
          commission_amount: c.commission_amount as number,
          status: c.status as string,
          quarantine_until: c.quarantine_until as string,
          created_at: c.created_at as string,
          order_number: (orders?.order_number as string) ?? null,
        };
      }) as AffiliateCommission[];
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
