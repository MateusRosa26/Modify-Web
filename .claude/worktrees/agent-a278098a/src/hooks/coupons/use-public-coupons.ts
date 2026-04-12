import { useQuery } from '@tanstack/react-query';
import { supabase } from '@lib/supabase';

export interface PublicCoupon {
  id: string;
  code: string;
  discount_type: 'percentage' | 'fixed' | 'free_shipping';
  discount_value: number;
  max_discount_amount: number | null;
  min_purchase_amount: number | null;
  valid_until: string | null;
  applicable_product_ids: string[] | null;
  current_uses: number;
  max_uses: number | null;
  origin: 'seller' | 'platform';
}

interface RawCouponRow {
  id: string;
  code: string;
  discount_type: 'percentage' | 'fixed' | 'free_shipping';
  discount_value: number;
  max_discount_amount: number | null;
  min_purchase_amount: number | null;
  valid_until: string | null;
  applicable_product_ids: string[] | null;
  applicable_seller_ids?: string[] | null;
  current_uses: number;
  max_uses: number | null;
  seller_id: string | null;
}

const FIELDS =
  'id,code,discount_type,discount_value,max_discount_amount,min_purchase_amount,valid_until,applicable_product_ids,current_uses,max_uses,seller_id';
const PLATFORM_FIELDS = FIELDS + ',applicable_seller_ids';

function isValid(c: RawCouponRow): boolean {
  if (c.valid_until && new Date(c.valid_until) < new Date()) return false;
  if (c.max_uses !== null && c.current_uses >= c.max_uses) return false;
  return true;
}

function matchesProduct(c: RawCouponRow, productId?: string): boolean {
  if (!productId) return true;
  if (!c.applicable_product_ids || c.applicable_product_ids.length === 0) return true;
  return c.applicable_product_ids.includes(productId);
}

function toPublicCoupon(c: RawCouponRow): PublicCoupon {
  return {
    id: c.id,
    code: c.code,
    discount_type: c.discount_type,
    discount_value: c.discount_value,
    max_discount_amount: c.max_discount_amount,
    min_purchase_amount: c.min_purchase_amount,
    valid_until: c.valid_until,
    applicable_product_ids: c.applicable_product_ids,
    current_uses: c.current_uses,
    max_uses: c.max_uses,
    origin: c.seller_id ? 'seller' : 'platform',
  };
}

export const usePublicCoupons = (sellerId: string | null, productId?: string) => {
  // Query 1: seller coupons
  const { data: sellerCoupons = [], isLoading: isLoadingSeller } = useQuery<RawCouponRow[]>({
    queryKey: ['public-coupons-seller', sellerId],
    enabled: !!sellerId,
    staleTime: 60_000,
    queryFn: async () => {
      const { data, error } = await supabase
        .from('coupons')
        .select(FIELDS)
        .eq('seller_id', sellerId!)
        .eq('is_active', true)
        .eq('is_public', true)
        .order('discount_value', { ascending: false });
      if (error) throw error;
      return (data ?? []) as unknown as RawCouponRow[];
    },
  });

  // Query 2: platform coupons (seller_id IS NULL)
  const { data: platformCoupons = [], isLoading: isLoadingPlatform } = useQuery<RawCouponRow[]>({
    queryKey: ['public-coupons-platform', sellerId],
    enabled: !!sellerId,
    staleTime: 60_000,
    queryFn: async () => {
      const { data, error } = await supabase
        .from('coupons')
        .select(PLATFORM_FIELDS)
        .is('seller_id', null)
        .eq('is_active', true)
        .eq('is_public', true)
        .order('discount_value', { ascending: false });
      if (error) throw error;
      return (data ?? []) as unknown as RawCouponRow[];
    },
  });

  const isLoading = isLoadingSeller || isLoadingPlatform;

  // Filter and combine: seller first, platform second
  const filteredSeller = sellerCoupons
    .filter(c => isValid(c) && matchesProduct(c, productId))
    .map(toPublicCoupon);

  const filteredPlatform = platformCoupons
    .filter(c => {
      if (!isValid(c) || !matchesProduct(c, productId)) return false;
      const sellerIds: string[] | null = c.applicable_seller_ids ?? null;
      if (sellerIds && sellerIds.length > 0) {
        return sellerId ? sellerIds.includes(sellerId) : false;
      }
      return true;
    })
    .map(toPublicCoupon);

  const coupons = [...filteredSeller, ...filteredPlatform];

  return {
    coupons,
    sellerCoupons: filteredSeller,
    platformCoupons: filteredPlatform,
    isLoading,
    count: coupons.length,
  };
};
