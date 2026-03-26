import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@lib/supabase';

export interface PlatformCoupon {
  id: string;
  code: string;
  discount_type: 'percentage' | 'fixed';
  discount_value: number;
  max_discount_amount: number | null;
  min_purchase_amount: number | null;
  max_uses: number | null;
  max_uses_per_user: number;
  current_uses: number;
  valid_from: string | null;
  valid_until: string | null;
  applicable_product_ids: string[] | null;
  applicable_seller_ids: string[] | null;
  is_public: boolean;
  is_active: boolean;
  seller_id: null;
  subsidy_type: 'platform';
  created_at: string;
}

export type CreatePlatformCouponData = Omit<
  PlatformCoupon,
  'id' | 'current_uses' | 'created_at' | 'subsidy_type' | 'seller_id' | 'is_public'
>;

interface SellerOption {
  id: string;
  brand_name: string;
}

const QUERY_KEY = 'admin-platform-coupons';
const SELLERS_QUERY_KEY = 'admin-sellers-list';

export const useAdminCoupons = () => {
  const queryClient = useQueryClient();

  // Fetch all platform coupons (seller_id IS NULL)
  const { data: coupons = [], isLoading } = useQuery<PlatformCoupon[]>({
    queryKey: [QUERY_KEY],
    staleTime: 60_000,
    queryFn: async () => {
      const { data, error } = await supabase
        .from('coupons')
        .select('*')
        .is('seller_id', null)
        .order('created_at', { ascending: false });
      if (error) throw error;
      return data as PlatformCoupon[];
    },
  });

  // Fetch all sellers for the restriction dropdown
  const { data: sellers = [] } = useQuery<SellerOption[]>({
    queryKey: [SELLERS_QUERY_KEY],
    staleTime: 5 * 60_000,
    queryFn: async () => {
      const { data, error } = await supabase
        .from('seller_profiles')
        .select('id, brand_name')
        .order('brand_name', { ascending: true });
      if (error) throw error;
      return data as SellerOption[];
    },
  });

  const createCoupon = useMutation({
    mutationFn: async (input: CreatePlatformCouponData) => {
      const { data, error } = await supabase
        .from('coupons')
        .insert({
          ...input,
          seller_id: null,
          subsidy_type: 'platform',
          is_public: false,
          platform_share_percent: 100,
          current_uses: 0,
        })
        .select()
        .maybeSingle();
      if (error) throw error;
      return data;
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: [QUERY_KEY] }),
  });

  const updateCoupon = useMutation({
    mutationFn: async ({ id, ...updates }: Partial<PlatformCoupon> & { id: string }) => {
      const { error } = await supabase
        .from('coupons')
        .update(updates)
        .eq('id', id);
      if (error) throw error;
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: [QUERY_KEY] }),
  });

  const deleteCoupon = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from('coupons').delete().eq('id', id);
      if (error) throw error;
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: [QUERY_KEY] }),
  });

  const toggleActive = (coupon: PlatformCoupon) =>
    updateCoupon.mutateAsync({ id: coupon.id, is_active: !coupon.is_active });

  // Generate unique code: MODIFY + 4 random digits
  const generateCode = async (): Promise<string> => {
    const prefix = 'MODIFY';

    for (let attempt = 0; attempt < 10; attempt++) {
      const digits = Math.floor(1000 + Math.random() * 9000).toString();
      const candidate = `${prefix}${digits}`;
      const { count } = await supabase
        .from('coupons')
        .select('id', { count: 'exact', head: true })
        .eq('code', candidate);
      if (count === 0) return candidate;
    }
    return `${prefix}${Date.now().toString().slice(-4)}`;
  };

  return {
    coupons,
    isLoading,
    sellers,
    createCoupon,
    updateCoupon,
    deleteCoupon,
    toggleActive,
    generateCode,
  };
};
