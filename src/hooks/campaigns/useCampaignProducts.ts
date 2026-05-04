import { useQuery } from '@tanstack/react-query';
import { supabase } from '@lib/supabase';
import type { CampaignProductResolved } from '@/types/campaign';

export interface CampaignExtraFilters {
  category?: string;
  gender?: string;
  min_price?: number;
  max_price?: number;
  store_ids?: string[];
}

export function useCampaignProducts(
  campaignId: string | undefined,
  extraFilters: CampaignExtraFilters = {},
  preview = false,
) {
  return useQuery({
    queryKey: ['campaign-products', campaignId, extraFilters, preview],
    queryFn: async (): Promise<CampaignProductResolved[]> => {
      if (!campaignId) return [];
      const { data, error } = await supabase.rpc('get_campaign_products', {
        p_campaign_id: campaignId,
        p_extra_filters: extraFilters,
        p_preview: preview,
      });
      if (error) throw error;
      return (data ?? []) as CampaignProductResolved[];
    },
    enabled: !!campaignId,
    staleTime: preview ? 0 : 5 * 60_000,
  });
}
