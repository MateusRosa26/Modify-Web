import { useQuery } from '@tanstack/react-query';
import { supabase } from '@lib/supabase';

export interface HomepageStore {
  id: string;
  brand_name: string | null;
  bio: string | null;
  profile_image: string | null;
  cover_image: string | null;
  vertical_banner?: string | null;
  average_rating: number;
  total_reviews: number;
  is_verified: boolean;
  is_active: boolean;
  total_orders: number;
  completed_orders: number;
  category_key?: string;
  style_tags?: string[] | null;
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
          vertical_banner,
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

      // Buscar tags para cada loja
      const storesWithTags = await Promise.all(
        data.map(async (store: any) => {
          // Buscar tags da loja (valores)
          const { data: tagsData, error: tagsError } = await supabase
            .from('seller_profile_tags')
            .select('tag_value')
            .eq('seller_profile_id', store.id);

          if (tagsError) {
            console.error(`Erro ao buscar tags da loja ${store.id}:`, tagsError);
          }

          // Buscar labels das tags
          let style_tags: string[] = [];
          if (tagsData && tagsData.length > 0) {
            const tagValues = tagsData.map((tag: any) => tag.tag_value);
            const { data: tagsLabelsData, error: tagsLabelsError } = await supabase
              .from('seller_tags')
              .select('label, value')
              .in('value', tagValues);

            if (tagsLabelsError) {
              console.error(`Erro ao buscar labels das tags:`, tagsLabelsError);
              // Fallback para os valores
              style_tags = tagValues;
            } else {
              // Usar os labels em vez dos values
              style_tags = (tagsLabelsData || []).map((tag: any) => tag.label);
            }
          }

          // Transformar category de array para objeto único
          const category = Array.isArray(store.category) && store.category.length > 0 
            ? store.category[0] 
            : store.category || undefined;

          return {
            ...store,
            category,
            style_tags,
          };
        })
      );

      return storesWithTags as HomepageStore[];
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

