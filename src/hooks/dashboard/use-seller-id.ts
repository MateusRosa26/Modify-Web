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

      console.log('[useSellerId:queryFn] Querying seller_profiles for user_id:', user.id);

      const { data, error } = await supabase
        .from('seller_profiles')
        .select('id, slug')
        .eq('user_id', user.id)
        .single();

      console.log('[useSellerId:queryFn] seller_profiles result:', { data, error: error?.message || null, code: error?.code || null });

      if (error) throw error;

      const { count, error: prodError } = await supabase
        .from('products')
        .select('id', { count: 'exact', head: true })
        .eq('seller_id', data.id)
        .eq('status', 'ACTIVE');

      console.log('[useSellerId:queryFn] products count:', count, 'error:', prodError?.message || null);

      return {
        id: data.id as string,
        slug: (data.slug || '') as string,
        hasProducts: (count ?? 0) > 0,
      };
    },
    enabled: !!user?.id,
    staleTime: Infinity, // seller ID never changes
  });

  const result = {
    sellerId: user?.id ?? null,
    sellerProfileId: data?.id ?? null,
    slug: data?.slug ?? null,
    hasProducts: data?.hasProducts ?? null,
    isLoading,
    error: error as Error | null,
  };

  // Temporary debug — remove after fixing dashboard data issue
  if (typeof window !== 'undefined') {
    console.log('[useSellerId]', {
      sellerId: result.sellerId,
      sellerProfileId: result.sellerProfileId,
      isLoading,
      error: error ? (error as Error).message : null,
      hasProducts: result.hasProducts,
    });
  }

  return result;
}
