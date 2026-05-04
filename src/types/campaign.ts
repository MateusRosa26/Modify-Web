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

// =====================================================
// Seasonal Campaign types
// =====================================================

export type AutoSortKey = 'rating' | 'best_sellers' | 'recent' | 'random';

export interface Campaign {
  id: string;
  name: string;
  slug: string;
  subtitle: string | null;
  description: string | null;
  hero_image_url: string | null;
  starts_at: string;
  ends_at: string;
  priority: number;
  is_active: boolean;
  show_on_home: boolean;
  product_limit: number;
  filter_categories: string[] | null;
  filter_gender: string | null;
  filter_min_price: number | null;
  filter_max_price: number | null;
  auto_sort: AutoSortKey[];
  theme_color: string | null;
  background_color: string | null;
  cta_label: string;
  created_at: string;
  updated_at: string;
}

export interface CampaignStore {
  campaign_id: string;
  store_id: string;
  is_featured: boolean;
  sort_order: number | null;
}

export interface CampaignPinnedProduct {
  campaign_id: string;
  product_id: string;
  sort_order: number;
}

export interface CampaignProductResolved {
  product_id: string;
  pos: number;
  source: 'pinned' | 'featured' | 'regular' | 'global';
}

export interface CampaignWithProducts {
  campaign: Pick<Campaign, 'id' | 'name' | 'slug' | 'subtitle' | 'theme_color' | 'background_color' | 'cta_label'>;
  product_ids: string[];
}

export type CampaignStatus = 'agendada' | 'ativa' | 'expirada' | 'desligada';

export function computeCampaignStatus(c: Pick<Campaign, 'is_active' | 'starts_at' | 'ends_at'>): CampaignStatus {
  if (!c.is_active) return 'desligada';
  const now = new Date();
  const start = new Date(c.starts_at);
  const end = new Date(c.ends_at);
  if (now < start) return 'agendada';
  if (now > end) return 'expirada';
  return 'ativa';
}
