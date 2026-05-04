import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@lib/supabase';
import type { CampaignPinnedProduct } from '@/types/campaign';

export function useCampaignPinnedProducts(campaignId: string | undefined) {
  return useQuery({
    queryKey: ['campaign-pinned', campaignId],
    queryFn: async (): Promise<CampaignPinnedProduct[]> => {
      if (!campaignId) return [];
      const { data, error } = await supabase
        .from('campaign_products')
        .select('*')
        .eq('campaign_id', campaignId)
        .order('sort_order');
      if (error) throw error;
      return (data ?? []) as CampaignPinnedProduct[];
    },
    enabled: !!campaignId,
    staleTime: 0,
  });
}

export function useUpsertPinnedProduct() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (row: CampaignPinnedProduct) => {
      const { error } = await supabase.from('campaign_products').upsert(row);
      if (error) throw error;
    },
    onSuccess: (_, vars) => {
      queryClient.invalidateQueries({ queryKey: ['campaign-pinned', vars.campaign_id] });
    },
  });
}

export function useRemovePinnedProduct() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ campaign_id, product_id }: { campaign_id: string; product_id: string }) => {
      const { error } = await supabase
        .from('campaign_products')
        .delete()
        .eq('campaign_id', campaign_id)
        .eq('product_id', product_id);
      if (error) throw error;
    },
    onSuccess: (_, vars) => {
      queryClient.invalidateQueries({ queryKey: ['campaign-pinned', vars.campaign_id] });
    },
  });
}
