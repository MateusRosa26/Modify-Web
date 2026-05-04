import { useQuery } from '@tanstack/react-query';
import { supabase } from '@lib/supabase';
import type { CampaignWithProducts } from '@/types/campaign';

export interface UseActiveCampaignsOptions {
  sectionLimit?: number;
  maxCampaigns?: number;
}

export function useActiveCampaigns(options: UseActiveCampaignsOptions = {}) {
  const { sectionLimit = 10, maxCampaigns = 2 } = options;
  return useQuery({
    queryKey: ['campaigns', 'active', sectionLimit, maxCampaigns],
    queryFn: async (): Promise<CampaignWithProducts[]> => {
      const { data, error } = await supabase.rpc('get_active_campaigns_with_products', {
        p_section_limit: sectionLimit,
        p_max_campaigns: maxCampaigns,
      });
      if (error) throw error;
      return (data ?? []) as CampaignWithProducts[];
    },
    staleTime: 5 * 60_000,
  });
}
