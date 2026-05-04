import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@lib/supabase';
import type { CampaignStore } from '@/types/campaign';

export function useCampaignStores(campaignId: string | undefined) {
  return useQuery({
    queryKey: ['campaign-stores', campaignId],
    queryFn: async (): Promise<CampaignStore[]> => {
      if (!campaignId) return [];
      const { data, error } = await supabase
        .from('campaign_stores')
        .select('*')
        .eq('campaign_id', campaignId)
        .order('is_featured', { ascending: false })
        .order('sort_order', { ascending: true, nullsFirst: false });
      if (error) throw error;
      return (data ?? []) as CampaignStore[];
    },
    enabled: !!campaignId,
    staleTime: 0,
  });
}

export function useUpsertCampaignStore() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (row: CampaignStore) => {
      const { error } = await supabase.from('campaign_stores').upsert(row);
      if (error) throw error;
    },
    onSuccess: (_, vars) => {
      queryClient.invalidateQueries({ queryKey: ['campaign-stores', vars.campaign_id] });
    },
  });
}

export function useRemoveCampaignStore() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ campaign_id, store_id }: { campaign_id: string; store_id: string }) => {
      const { error } = await supabase
        .from('campaign_stores')
        .delete()
        .eq('campaign_id', campaign_id)
        .eq('store_id', store_id);
      if (error) throw error;
    },
    onSuccess: (_, vars) => {
      queryClient.invalidateQueries({ queryKey: ['campaign-stores', vars.campaign_id] });
    },
  });
}
