export interface CouponCampaign {
  id: string;
  seller_id: string;
  code_prefix: string;
  discount_type: 'percentage' | 'fixed' | 'free_shipping';
  discount_value: number;
  min_purchase_amount: number | null;
  max_discount_amount: number | null;
  valid_from: string;
  valid_until: string;
  source_type: 'insight' | 'segment' | 'manual';
  source_key: string | null;
  target_segment_keys: string[];
  total_codes: number;
  used_codes: number;
  is_active: boolean;
  dispatch_status: 'pending' | 'dispatching' | 'completed' | 'failed';
  created_at: string;
}

export interface CouponCode {
  id: string;
  campaign_id: string;
  code: string;
  customer_id: string;
  status: 'pending' | 'sent' | 'used' | 'expired';
  email_sent_at: string | null;
  used_at: string | null;
  order_id: string | null;
  discount_amount: number | null;
  created_at: string;
}

export interface CampaignUsageRow {
  coupon_code_id: string;
  campaign_id: string;
  order_id: string;
  user_id: string;
  original_amount: number;
  discount_amount: number;
  final_amount: number;
  used_at: string;
}

export interface CampaignPreset {
  sourceType: 'insight' | 'segment';
  sourceKey: string;
  codePrefixSuggestion: string;
  discountType: 'percentage' | 'fixed' | 'free_shipping';
  discountValue: number;
  validityDays: number;
  targetSegmentKeys: string[];
}

export interface PrepareCampaignResult {
  totalSegment: number;
  eligible: number;
  excluded: number;
}

export interface DispatchResult {
  sent: number;
  failed: number;
  remaining: number;
}

export interface CampaignWithMetrics extends CouponCampaign {
  revenue: number;
  totalDiscount: number;
  roi: number;
}
