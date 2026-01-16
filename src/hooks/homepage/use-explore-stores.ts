import { useQuery } from '@tanstack/react-query';
import { supabase } from '@lib/supabase';

export interface StoreWithProducts {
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
  products: Array<{
    id: string;
    name: string;
    price: number;
    sale_price: number | null;
    slug: string | null;
    images: Array<{
      id: string;
      image: string;
      is_primary: boolean;
    }>;
  }>;
}

interface UseExploreStoresOptions {
  limit?: number;
  tagFilters?: string[]; // Array de valores de tags para filtrar
}

export function useExploreStores(options: UseExploreStoresOptions = {}) {
  const { limit = 50, tagFilters } = options;
  const normalizedTagFilters = tagFilters && tagFilters.length > 0 ? tagFilters.sort() : undefined;

  const { data: stores = [], isLoading, error, refetch } = useQuery({
    queryKey: ['explore-stores', limit, normalizedTagFilters],
    queryFn: async (): Promise<StoreWithProducts[]> => {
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

      // Se houver filtros de tags, buscar apenas lojas que têm essas tags
      if (normalizedTagFilters && normalizedTagFilters.length > 0) {
        // Buscar IDs de lojas que têm pelo menos uma das tags selecionadas
        const { data: storesWithTags, error: tagsError } = await supabase
          .from('seller_profile_tags')
          .select('seller_profile_id')
          .in('tag_value', normalizedTagFilters);

        if (tagsError) {
          console.error('Erro ao buscar lojas com tags:', tagsError);
        } else if (storesWithTags && storesWithTags.length > 0) {
          const storeIds = [...new Set(storesWithTags.map((item: any) => item.seller_profile_id))];
          query = query.in('id', storeIds);
        } else {
          // Se não há lojas com essas tags, retornar array vazio
          return [];
        }
      }

      const { data: storesData, error: storesError } = await query
        .order('average_rating', { ascending: false })
        .order('total_orders', { ascending: false })
        .limit(limit);

      if (storesError) {
        throw new Error(`Erro ao buscar lojas: ${storesError.message}`);
      }

      if (!storesData || storesData.length === 0) {
        return [];
      }

      // Buscar produtos para cada loja (máximo 4 produtos por loja)
      const storesWithProducts = await Promise.all(
        storesData.map(async (store: any) => {
          const { data: productsData, error: productsError } = await supabase
            .from('products')
            .select(`
              id,
              name,
              price,
              sale_price,
              slug,
              product_images(
                id,
                image,
                is_primary
              )
            `)
            .eq('seller_id', store.id)
            .eq('status', 'ACTIVE')
            .order('created_at', { ascending: false })
            .limit(4);

          if (productsError) {
            console.error(`Erro ao buscar produtos da loja ${store.id}:`, productsError);
          }

          // Processar imagens dos produtos
          const products = (productsData || []).map((product: any) => ({
            id: product.id,
            name: product.name,
            price: product.price,
            sale_price: product.sale_price,
            slug: product.slug,
            images: Array.isArray(product.product_images)
              ? product.product_images
                  .filter((img: any) => img.is_primary)
                  .slice(0, 1)
                  .map((img: any) => ({
                    id: img.id,
                    image: img.image,
                    is_primary: img.is_primary,
                  }))
              : [],
          }));

          // Transformar category de array para objeto único
          const category = Array.isArray(store.category) && store.category.length > 0
            ? store.category[0]
            : store.category || undefined;

          return {
            ...store,
            category,
            products,
          } as StoreWithProducts;
        })
      );

      return storesWithProducts;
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

