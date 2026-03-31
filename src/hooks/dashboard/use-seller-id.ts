import { useQuery } from '@tanstack/react-query';
import { useAuth } from '@contexts/AuthContext';
import { supabase } from '@lib/supabase';

interface UseSellerIdResult {
  sellerId: string | null;        // auth user id
  sellerProfileId: string | null; // seller_profiles.id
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
        .select('id')
        .eq('user_id', user.id)
        .single();

      if (error) throw error;
      return data.id as string;
    },
    enabled: !!user?.id,
    staleTime: Infinity, // seller ID never changes
  });

  return {
    sellerId: user?.id ?? null,
    sellerProfileId: data ?? null,
    isLoading,
    error: error as Error | null,
  };
}
