import { useQuery } from '@tanstack/react-query';
import { supabase } from '@lib/supabase';

export interface HomepageStore {
  id: string;
  brand_name: string | null;
  bio: string | null;
  profile_image: string | null;
  cover_image: string | null;
  average_rating: number;
  total_reviews: number;
  is_verified: boolean;
  is_active: boolean;
  total_orders: number;
  completed_orders: number;
  category_key?: string;
  category?: {
    key: string;
    label: string;
    icon: string;
    color: string;
  };
}

interface UseHomepageStoresOptions {
  limit?: number;
  featured?: boolean;
}

export function useHomepageStores(options: UseHomepageStoresOptions = {}) {
  const { limit = 20, featured = false } = options;

  const { data: stores = [], isLoading, error, refetch } = useQuery({
    queryKey: ['homepage-stores', limit, featured],
    queryFn: async (): Promise<HomepageStore[]> => {
      let query = supabase
        .from('seller_profiles')
        .select(`
          id,
          brand_name,
          bio,
          profile_image,
          cover_image,
          average_rating,
          total_reviews,
          is_verified,
          is_active,
          total_orders,
          completed_orders,
          category_key,
          category:seller_categories(
            key,
            label,
            icon,
            color
          )
        `)
        .eq('is_active', true)
        .eq('is_accepting_orders', true);

      // Se featured, ordenar por avaliação e número de pedidos
      if (featured) {
        query = query
          .order('average_rating', { ascending: false })
          .order('total_orders', { ascending: false });
      } else {
        query = query.order('created_at', { ascending: false });
      }

      query = query.limit(limit);

      const { data, error: queryError } = await query;

      if (queryError) {
        throw new Error(`Erro ao buscar lojas: ${queryError.message}`);
      }

      if (!data) {
        return [];
      }

      // Transformar category de array para objeto único
      return data.map((store: any) => ({
        ...store,
        category: Array.isArray(store.category) && store.category.length > 0 
          ? store.category[0] 
          : store.category || undefined
      })) as HomepageStore[];
    },
    staleTime: 10 * 60 * 1000, // 10 minutos
    gcTime: 30 * 60 * 1000, // 30 minutos
    refetchOnWindowFocus: false,
  });

  return {
    stores,
    isLoading,
    error,
    refetch,
  };
}

