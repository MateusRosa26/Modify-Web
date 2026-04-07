import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@lib/supabase';
import { useAuthSupabase } from '@hooks/auth/use-auth-supabase';

export interface SellerCoupon {
  id: string;
  code: string;
  discount_type: 'percentage' | 'fixed' | 'free_shipping';
  discount_value: number;
  max_discount_amount: number | null;
  min_purchase_amount: number | null;
  max_uses: number | null;
  max_uses_per_user: number;
  current_uses: number;
  valid_from: string | null;
  valid_until: string | null;
  applicable_product_ids: string[] | null;
  is_public: boolean;
  is_active: boolean;
  seller_id: string;
  subsidy_type: 'seller';
  created_at: string;
}

export type CreateCouponData = Omit<SellerCoupon,
  'id' | 'current_uses' | 'created_at' | 'subsidy_type' | 'seller_id'
>;

const QUERY_KEY = 'seller-coupons';

export const useSellerCoupons = () => {
  const { user } = useAuthSupabase();
  const queryClient = useQueryClient();

  // Fetch seller_profile for current user
  const { data: sellerProfile } = useQuery({
    queryKey: ['seller-profile-coupons', user?.id],
    enabled: !!user,
    queryFn: async () => {
      const { data, error } = await supabase
        .from('seller_profiles')
        .select('id, brand_name')
        .eq('user_id', user!.id)
        .single();
      if (error) throw error;
      return data;
    },
    staleTime: Infinity,
  });

  const sellerId = sellerProfile?.id ?? null;

  const { data: coupons = [], isLoading } = useQuery<SellerCoupon[]>({
    queryKey: [QUERY_KEY, sellerId],
    enabled: !!sellerId,
    queryFn: async () => {
      const { data, error } = await supabase
        .from('coupons')
        .select('*')
        .eq('seller_id', sellerId!)
        .order('created_at', { ascending: false });
      if (error) throw error;
      return data as SellerCoupon[];
    },
  });

  const createCoupon = useMutation({
    mutationFn: async (input: CreateCouponData) => {
      if (!user) throw new Error('Usuário não autenticado');

      // Busca o seller_id diretamente para evitar dependência de timing
      const { data: profile, error: profileError } = await supabase
        .from('seller_profiles')
        .select('id')
        .eq('user_id', user.id)
        .single();

      if (profileError || !profile) {
        throw new Error('Perfil de vendedor não encontrado. Recarregue a página.');
      }

      const { data, error } = await supabase
        .from('coupons')
        .insert({
          ...input,
          seller_id: profile.id,
          subsidy_type: 'seller',
          current_uses: 0,
          platform_share_percent: 0,
        })
        .select()
        .maybeSingle();
      if (error) throw error;
      return data;
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: [QUERY_KEY, sellerId] }),
  });

  const updateCoupon = useMutation({
    mutationFn: async ({ id, ...updates }: Partial<SellerCoupon> & { id: string }) => {
      const { error } = await supabase
        .from('coupons')
        .update(updates)
        .eq('id', id);
      if (error) throw error;
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: [QUERY_KEY, sellerId] }),
  });

  const deleteCoupon = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from('coupons').delete().eq('id', id);
      if (error) throw error;
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: [QUERY_KEY, sellerId] }),
  });

  const toggleActive = (coupon: SellerCoupon) =>
    updateCoupon.mutateAsync({ id: coupon.id, is_active: !coupon.is_active });

  // Gera código único: prefixo da marca + 4 dígitos aleatórios
  const generateCode = async (): Promise<string> => {
    const prefix = (sellerProfile?.brand_name ?? 'LOJA')
      .toUpperCase()
      .replace(/[^A-Z0-9]/g, '')
      .slice(0, 4)
      .padEnd(4, 'X');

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
    sellerProfile,
    sellerId,
    createCoupon,
    updateCoupon,
    deleteCoupon,
    toggleActive,
    generateCode,
  };
};
