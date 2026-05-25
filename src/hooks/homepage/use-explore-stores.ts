import { useQuery } from '@tanstack/react-query';
import { supabase } from '@lib/supabase';
import type { StoreSortOption } from '@components/store/StoreTagFilters';
import { getSellerIdsWithActiveProducts } from '@utils/seller-active-stores';

export interface StoreWithProducts {
  id: string;
  slug: string | null;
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
  tagFilters?: string[];
  search?: string;
  sort?: StoreSortOption;
}

export function useExploreStores(options: UseExploreStoresOptions = {}) {
  const { limit = 50, tagFilters, search, sort = 'recommended' } = options;
  const normalizedTagFilters = tagFilters && tagFilters.length > 0 ? tagFilters.sort() : undefined;
  const searchTrimmed = search?.trim();
  const hasSearch = Boolean(searchTrimmed);

  const { data: stores = [], isLoading, error, refetch } = useQuery({
    queryKey: ['explore-stores', limit, normalizedTagFilters, searchTrimmed ?? null, sort],
    queryFn: async (): Promise<StoreWithProducts[]> => {
      const sellerIdsWithProducts = await getSellerIdsWithActiveProducts();
      if (sellerIdsWithProducts.length === 0) return [];

      let query = supabase
        .from('seller_profiles_visible')
        .select(`
          id,
          slug,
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
        .eq('is_accepting_orders', true)
        .in('id', sellerIdsWithProducts)
        // Só exibe lojas que já adicionaram banner (cover_image horizontal OU vertical_banner)
        .or('cover_image.not.is.null,vertical_banner.not.is.null');

      // Filtro por tags
      if (normalizedTagFilters && normalizedTagFilters.length > 0) {
        const { data: storesWithTags, error: tagsError } = await supabase
          .from('seller_profile_tags')
          .select('seller_profile_id')
          .in('tag_value', normalizedTagFilters);

        if (tagsError) {
          console.error('Erro ao buscar lojas com tags:', tagsError);
        } else if (storesWithTags && storesWithTags.length > 0) {
          const storeIdsFromTags = [...new Set(storesWithTags.map((item: any) => item.seller_profile_id))];
          const storeIds = storeIdsFromTags.filter((id) => sellerIdsWithProducts.includes(id));
          if (storeIds.length === 0) return [];
          query = query.in('id', storeIds);
        } else {
          return [];
        }
      }

      // Busca por nome (case-insensitive)
      if (hasSearch) {
        query = query.ilike('brand_name', `%${searchTrimmed}%`);
      }

      // Ordenação
      if (sort === 'az') {
        query = query
          .order('brand_name', { ascending: true, nullsFirst: false })
          .order('average_rating', { ascending: false });
      } else if (sort === 'rating') {
        query = query
          .order('average_rating', { ascending: false })
          .order('total_reviews', { ascending: false });
      } else {
        query = query
          .order('average_rating', { ascending: false })
          .order('total_orders', { ascending: false });
      }

      const { data: storesData, error: storesError } = await query.limit(limit);

      if (storesError) {
        throw new Error(`Erro ao buscar lojas: ${storesError.message}`);
      }

      if (!storesData || storesData.length === 0) {
        return [];
      }

      // Buscar produtos e tags para cada loja
      const storesWithProducts = await Promise.all(
        storesData.map(async (store: any) => {
          // Buscar produtos ordenados pelos mais visualizados (views_count) em ordem decrescente
          // Sem limite - produtos preenchem todo o espaço horizontal disponível
          const { data: productsData, error: productsError } = await supabase
            .from('products')
            .select(`
              id,
              name,
              price,
              sale_price,
              slug,
              short_id,
              genders,
              primary_gender,
              views_count,
              categories:category_id(slug, gender),
              subcategories:product_subcategories!subcategory_id(slug),
              product_images(
                id,
                image,
                is_primary
              )
            `)
            .eq('seller_id', store.id)
            .eq('status', 'ACTIVE')
            .order('views_count', { ascending: false, nullsFirst: false });

          if (productsError) {
            console.error(`Erro ao buscar produtos da loja ${store.id}:`, productsError);
          }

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

          // Processar imagens dos produtos
          const products = (productsData || []).map((product: any) => ({
            id: product.id,
            name: product.name,
            price: product.price,
            sale_price: product.sale_price,
            slug: product.slug,
            short_id: product.short_id ?? null,
            genders: product.genders ?? null,
            primary_gender: product.primary_gender ?? null,
            categories: product.categories ?? null,
            subcategories: product.subcategories ?? null,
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
            style_tags,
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

