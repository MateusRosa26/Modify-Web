import { useQuery } from '@tanstack/react-query';
import { useAuth } from '@contexts/AuthContext';
import { supabase } from '@lib/supabase';

interface UseSellerIdResult {
  sellerId: string | null;        // auth user id
  sellerProfileId: string | null; // seller_profiles.id
  slug: string | null;
  hasProducts: boolean | null;
  isLoading: boolean;
  error: Error | null;
}

export function useSellerId(): UseSellerIdResult {
  const { user } = useAuth();

  const { data, isLoading, error } = useQuery({
    queryKey: ['seller-profile-id', user?.id],
    queryFn: async () => {
      if (!user?.id) throw new Error('User not authenticated');

      const { data, error } = await supabase
        .from('seller_profiles')
        .select('id, slug')
        .eq('user_id', user.id)
        .single();

      if (error) throw error;

      const { count } = await supabase
        .from('products')
        .select('id', { count: 'exact', head: true })
        .eq('seller_id', data.id)
        .eq('status', 'active');

      return {
        id: data.id as string,
        slug: (data.slug || '') as string,
        hasProducts: (count ?? 0) > 0,
      };
    },
    enabled: !!user?.id,
    staleTime: Infinity, // seller ID never changes
  });

  return {
    sellerId: user?.id ?? null,
    sellerProfileId: data?.id ?? null,
    slug: data?.slug ?? null,
    hasProducts: data?.hasProducts ?? null,
    isLoading,
    error: error as Error | null,
  };
}
