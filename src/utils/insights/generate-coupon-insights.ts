import type { Insight } from '../../types/insights';

interface CouponInsightData {
  code: string;
  roi: number;
  isActive: boolean;
}

export function generateCouponInsights(coupons: CouponInsightData[]): Insight[] {
  const insights: Insight[] = [];
  const now = new Date().toISOString();
  const expiresAt = new Date(Date.now() + 14 * 24 * 60 * 60 * 1000).toISOString();

  for (const coupon of coupons) {
    if (coupon.isActive && coupon.roi < 1 && coupon.roi > 0) {
      insights.push({
        id: `coupon_low_roi_${coupon.code}`,
        type: 'alert',
        title: `Cupom ${coupon.code} Não Está Compensando`,
        description: `Este cupom tem ROI de ${coupon.roi.toFixed(1)}x — o desconto está custando mais do que gera em receita. Reduza o percentual, aumente o valor mínimo de compra ou desative.`,
        trigger: `ROI: ${coupon.roi.toFixed(1)}x`,
        category: 'coupon',
        action_url: '/vendedor/cupons',
        created_at: now,
        expires_at: expiresAt,
      });
      break; // Only report one coupon at a time
    }
  }

  return insights;
}
