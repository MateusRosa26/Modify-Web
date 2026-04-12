import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@lib/supabase';
import { useAuthSupabase } from '@hooks/auth/use-auth-supabase';
import type {
  CouponCampaign,
  CouponCode,
  CampaignWithMetrics,
  PrepareCampaignResult,
  DispatchResult,
} from '../../types/campaign';

interface CreateCampaignInput {
  code_prefix: string;
  discount_type: 'percentage' | 'fixed' | 'free_shipping';
  discount_value: number;
  min_purchase_amount: number | null;
  max_discount_amount: number | null;
  valid_until: string;
  source_type: 'insight' | 'segment' | 'manual';
  source_key: string | null;
  target_segment_keys: string[];
}

export function useSellerCampaigns() {
  const { user } = useAuthSupabase();
  const queryClient = useQueryClient();

  const { data: sellerProfileId } = useQuery({
    queryKey: ['seller-profile-id-simple', user?.id],
    queryFn: async () => {
      if (!user?.id) return null;
      const { data } = await supabase
        .from('seller_profiles')
        .select('id')
        .eq('user_id', user.id)
        .single();
      return data?.id ?? null;
    },
    enabled: !!user?.id,
    staleTime: Infinity,
  });

  const campaignsQuery = useQuery({
    queryKey: ['seller-campaigns', sellerProfileId],
    queryFn: async (): Promise<CampaignWithMetrics[]> => {
      if (!sellerProfileId) return [];

      const { data: campaigns, error } = await supabase
        .from('coupon_campaigns')
        .select('*')
        .eq('seller_id', sellerProfileId)
        .order('created_at', { ascending: false });

      if (error) throw error;
      if (!campaigns || campaigns.length === 0) return [];

      const campaignIds = campaigns.map((c: CouponCampaign) => c.id);
      const { data: usage } = await supabase
        .from('campaign_usage')
        .select('campaign_id, original_amount, discount_amount')
        .in('campaign_id', campaignIds);

      const metrics: Record<string, { revenue: number; totalDiscount: number }> = {};
      (usage || []).forEach((u: { campaign_id: string; original_amount: number; discount_amount: number }) => {
        if (!metrics[u.campaign_id]) metrics[u.campaign_id] = { revenue: 0, totalDiscount: 0 };
        metrics[u.campaign_id].revenue += Number(u.original_amount) || 0;
        metrics[u.campaign_id].totalDiscount += Number(u.discount_amount) || 0;
      });

      return campaigns.map((c: CouponCampaign) => {
        const m = metrics[c.id] || { revenue: 0, totalDiscount: 0 };
        return {
          ...c,
          revenue: m.revenue,
          totalDiscount: m.totalDiscount,
          roi: m.totalDiscount > 0 ? (m.revenue - m.totalDiscount) / m.totalDiscount : 0,
        };
      });
    },
    enabled: !!sellerProfileId,
  });

  const useCampaignCodes = (campaignId: string | null) =>
    useQuery({
      queryKey: ['campaign-codes', campaignId],
      queryFn: async (): Promise<CouponCode[]> => {
        if (!campaignId) return [];
        const { data, error } = await supabase
          .from('coupon_codes')
          .select('*')
          .eq('campaign_id', campaignId)
          .order('created_at', { ascending: false });
        if (error) throw error;
        return data || [];
      },
      enabled: !!campaignId,
    });

  const createMutation = useMutation({
    mutationFn: async (input: CreateCampaignInput): Promise<CouponCampaign> => {
      if (!sellerProfileId) throw new Error('No seller profile');

      const { data, error } = await supabase
        .from('coupon_campaigns')
        .insert({
          seller_id: sellerProfileId,
          code_prefix: input.code_prefix.toUpperCase(),
          discount_type: input.discount_type,
          discount_value: input.discount_value,
          min_purchase_amount: input.min_purchase_amount,
          max_discount_amount: input.max_discount_amount,
          valid_from: new Date().toISOString(),
          valid_until: input.valid_until,
          source_type: input.source_type,
          source_key: input.source_key,
          target_segment_keys: input.target_segment_keys,
          dispatch_status: 'pending',
        })
        .select()
        .single();

      if (error) throw error;
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['seller-campaigns'] });
    },
  });

  const prepareMutation = useMutation({
    mutationFn: async (campaignId: string): Promise<PrepareCampaignResult> => {
      const { data, error } = await supabase.functions.invoke('prepare-campaign', {
        body: { campaign_id: campaignId },
      });
      if (error) throw error;
      if (!data?.success) throw new Error(data?.error || 'Failed to prepare campaign');
      return { totalSegment: data.totalSegment, eligible: data.eligible, excluded: data.excluded };
    },
  });

  const dispatchMutation = useMutation({
    mutationFn: async (campaignId: string): Promise<DispatchResult> => {
      const { data, error } = await supabase.functions.invoke('dispatch-campaign-emails', {
        body: { campaign_id: campaignId },
      });
      if (error) throw error;
      if (!data?.success) throw new Error(data?.error || 'Failed to dispatch');
      return { sent: data.sent, failed: data.failed, remaining: data.remaining };
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['seller-campaigns'] });
    },
  });

  const deleteMutation = useMutation({
    mutationFn: async (campaignId: string): Promise<void> => {
      if (!sellerProfileId) throw new Error('No seller profile');

      // Delete codes first (FK constraint)
      await supabase
        .from('coupon_codes')
        .delete()
        .eq('campaign_id', campaignId);

      const { error } = await supabase
        .from('coupon_campaigns')
        .delete()
        .eq('id', campaignId)
        .eq('seller_id', sellerProfileId)
        .eq('dispatch_status', 'pending');

      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['seller-campaigns'] });
    },
  });

  return {
    campaigns: campaignsQuery.data || [],
    isLoading: campaignsQuery.isLoading,
    isError: campaignsQuery.isError,
    useCampaignCodes,
    createCampaign: createMutation.mutateAsync,
    isCreating: createMutation.isPending,
    prepareCampaign: prepareMutation.mutateAsync,
    isPreparing: prepareMutation.isPending,
    dispatchCampaign: dispatchMutation.mutateAsync,
    isDispatching: dispatchMutation.isPending,
    deleteCampaign: deleteMutation.mutateAsync,
    isDeleting: deleteMutation.isPending,
  };
}
