import { useMutation } from '@tanstack/react-query';
import { supabase } from '@lib/supabase';
import type { CampaignProductResolved } from '@/types/campaign';

export interface CampaignPreviewConfig {
  filter_categories?: string[] | null;
  filter_gender?: string | null;
  filter_min_price?: number | null;
  filter_max_price?: number | null;
  auto_sort?: string[];
  product_limit?: number;
  stores?: Array<{ store_id: string; is_featured: boolean; sort_order: number | null }>;
  pinned_products?: Array<{ product_id: string; sort_order: number }>;
}

export function useCampaignPreview() {
  return useMutation({
    mutationFn: async (config: CampaignPreviewConfig): Promise<CampaignProductResolved[]> => {
      const { data, error } = await supabase.rpc('preview_campaign_products', {
        p_config: config,
      });
      if (error) throw error;
      return (data ?? []) as CampaignProductResolved[];
    },
  });
}
