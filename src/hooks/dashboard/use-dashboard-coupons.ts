import { useQuery } from '@tanstack/react-query';
import { supabase } from '@lib/supabase';
import { useSellerId } from './use-seller-id';
import type { DashboardPeriod } from './constants';

export interface CouponData {
  id: string;
  code: string;
  discountType: string;
  discountValue: number;
  currentUses: number;
  usageLimit: number | null;
  validUntil: string | null;
  revenue: number;
  totalDiscount: number;
  roi: number;
  avgTicket: number;
}

export interface CampaignData {
  id: string;
  codePrefix: string;
  discountType: string;
  discountValue: number;
  dispatchStatus: 'pending' | 'dispatching' | 'completed' | 'failed';
  totalCodes: number;
  usedCodes: number;
  validUntil: string;
  sourceType: 'insight' | 'segment' | 'manual';
  revenue: number;
  totalDiscount: number;
  roi: number;
  createdAt: string;
}

export interface DashboardCoupons {
  coupons: CouponData[];
  campaigns: CampaignData[];
}

export function useDashboardCoupons(_period: DashboardPeriod, enabled = true) {
  const { sellerProfileId } = useSellerId();

  return useQuery({
    queryKey: ['dashboard-coupons', sellerProfileId],
    queryFn: async (): Promise<DashboardCoupons> => {
      if (!sellerProfileId) throw new Error('No seller profile');

      // Fetch coupons and campaigns in parallel
      const [couponsRes, campaignsRes] = await Promise.all([
        supabase
          .from('coupons')
          .select('id, code, discount_type, discount_value, current_uses, usage_limit, valid_until')
          .eq('seller_id', sellerProfileId)
          .eq('is_active', true),
        supabase
          .from('coupon_campaigns')
          .select('id, code_prefix, discount_type, discount_value, dispatch_status, total_codes, used_codes, valid_until, source_type, created_at')
          .eq('seller_id', sellerProfileId)
          .eq('is_active', true)
          .order('created_at', { ascending: false }),
      ]);

      if (couponsRes.error) throw couponsRes.error;
      if (campaignsRes.error) throw campaignsRes.error;

      // ── Regular coupons ──
      const coupons = couponsRes.data || [];
      let couponData: CouponData[] = [];

      if (coupons.length > 0) {
        const couponIds = coupons.map((c) => c.id);
        const { data: allUsage } = await supabase
          .from('coupon_usage')
          .select('coupon_id, discount_amount, orders!inner(total_amount)')
          .in('coupon_id', couponIds)
          .eq('status', 'confirmed');

        type UsageRow = NonNullable<typeof allUsage>[number];
        const usageByCoupon: Record<string, UsageRow[]> = {};
        (allUsage || []).forEach((u) => {
          if (!usageByCoupon[u.coupon_id]) usageByCoupon[u.coupon_id] = [];
          usageByCoupon[u.coupon_id].push(u);
        });

        couponData = coupons.map((coupon) => {
          const usageItems = usageByCoupon[coupon.id] || [];
          const revenue = usageItems.reduce((sum, u) => {
            const orders = u.orders as unknown as { total_amount: string } | null;
            return sum + (Number(orders?.total_amount) || 0);
          }, 0);
          const totalDiscount = usageItems.reduce(
            (sum, u) => sum + (Number(u.discount_amount) || 0),
            0
          );
          const roi = totalDiscount > 0 ? (revenue - totalDiscount) / totalDiscount : 0;
          const avgTicket = usageItems.length > 0 ? revenue / usageItems.length : 0;

          return {
            id: coupon.id,
            code: coupon.code,
            discountType: coupon.discount_type,
            discountValue: coupon.discount_value,
            currentUses: coupon.current_uses || 0,
            usageLimit: coupon.usage_limit,
            validUntil: coupon.valid_until,
            revenue,
            totalDiscount,
            roi,
            avgTicket,
          };
        });
      }

      // ── Campaigns ──
      const campaigns = campaignsRes.data || [];
      let campaignData: CampaignData[] = [];

      if (campaigns.length > 0) {
        const campaignIds = campaigns.map((c) => c.id);
        const { data: campaignUsage } = await supabase
          .from('campaign_usage')
          .select('campaign_id, discount_amount, original_amount')
          .in('campaign_id', campaignIds);

        const usageByCampaign: Record<string, { revenue: number; discount: number }> = {};
        (campaignUsage || []).forEach((u) => {
          if (!usageByCampaign[u.campaign_id]) usageByCampaign[u.campaign_id] = { revenue: 0, discount: 0 };
          usageByCampaign[u.campaign_id].revenue += Number(u.original_amount) || 0;
          usageByCampaign[u.campaign_id].discount += Number(u.discount_amount) || 0;
        });

        campaignData = campaigns.map((c) => {
          const usage = usageByCampaign[c.id] || { revenue: 0, discount: 0 };
          return {
            id: c.id,
            codePrefix: c.code_prefix,
            discountType: c.discount_type,
            discountValue: c.discount_value,
            dispatchStatus: c.dispatch_status,
            totalCodes: c.total_codes,
            usedCodes: c.used_codes,
            validUntil: c.valid_until,
            sourceType: c.source_type,
            revenue: usage.revenue,
            totalDiscount: usage.discount,
            roi: usage.discount > 0 ? (usage.revenue - usage.discount) / usage.discount : 0,
            createdAt: c.created_at,
          };
        });
      }

      return { coupons: couponData, campaigns: campaignData };
    },
    enabled: enabled && !!sellerProfileId,
    staleTime: 15 * 60 * 1000,
  });
}
