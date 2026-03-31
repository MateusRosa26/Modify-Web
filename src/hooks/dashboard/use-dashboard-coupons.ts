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

export interface DashboardCoupons {
  coupons: CouponData[];
}

export function useDashboardCoupons(_period: DashboardPeriod, enabled = true) {
  const { sellerProfileId } = useSellerId();

  return useQuery({
    queryKey: ['dashboard-coupons', sellerProfileId],
    queryFn: async (): Promise<DashboardCoupons> => {
      if (!sellerProfileId) throw new Error('No seller profile');

      // Fetch active coupons
      const { data: coupons, error: couponsError } = await supabase
        .from('coupons')
        .select('id, code, discount_type, discount_value, current_uses, usage_limit, valid_until')
        .eq('seller_id', sellerProfileId)
        .eq('is_active', true);

      if (couponsError) throw couponsError;
      if (!coupons?.length) return { coupons: [] };

      // Single query for all coupon usage (fixes N+1)
      const couponIds = coupons.map((c) => c.id);
      const { data: allUsage } = await supabase
        .from('coupon_usage')
        .select('coupon_id, discount_amount, orders!inner(total_amount)')
        .in('coupon_id', couponIds)
        .eq('status', 'confirmed');

      // Group usage by coupon_id
      type UsageRow = NonNullable<typeof allUsage>[number];
      const usageByCoupon: Record<string, UsageRow[]> = {};
      (allUsage || []).forEach((u) => {
        if (!usageByCoupon[u.coupon_id]) usageByCoupon[u.coupon_id] = [];
        usageByCoupon[u.coupon_id].push(u);
      });

      const couponData: CouponData[] = coupons.map((coupon) => {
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

      return { coupons: couponData };
    },
    enabled: enabled && !!sellerProfileId,
    staleTime: 5 * 60 * 1000,
  });
}
