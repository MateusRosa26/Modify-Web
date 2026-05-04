import { useQuery } from '@tanstack/react-query';
import { supabase } from '@lib/supabase';
import type { Campaign } from '@/types/campaign';

export function useAdminCampaigns() {
  return useQuery({
    queryKey: ['campaigns', 'admin', 'list'],
    queryFn: async (): Promise<Campaign[]> => {
      const { data, error } = await supabase
        .from('campaigns')
        .select('*')
        .order('priority', { ascending: false })
        .order('starts_at', { ascending: false });
      if (error) throw error;
      return (data ?? []) as Campaign[];
    },
    staleTime: 0, // admin precisa ver mudanças imediatas
  });
}
