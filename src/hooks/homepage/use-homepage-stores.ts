import { useQuery } from '@tanstack/react-query';
import { supabase } from '@lib/supabase';
import { getSellerIdsWithActiveProducts } from '@utils/seller-active-stores';

export interface HomepageStore {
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
}

interface UseHomepageStoresOptions {
  limit?: number;
  featured?: boolean;
  /** Se false, a query não é executada (útil para carregamento sob demanda). */
  enabled?: boolean;
}

export function useHomepageStores(options: UseHomepageStoresOptions = {}) {
  const { limit = 20, featured = false, enabled = true } = options;

  const { data: stores = [], isLoading, error, refetch } = useQuery({
    queryKey: ['homepage-stores', limit, featured],
    enabled,
    queryFn: async (): Promise<HomepageStore[]> => {
      const sellerIdsWithProducts = await getSellerIdsWithActiveProducts();
      if (sellerIdsWithProducts.length === 0) return [];

      let query = supabase
        .from('seller_profiles')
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
        .eq('is_active', true)
        .eq('is_accepting_orders', true)
        .eq('hidden_from_homepage', false)
        .in('id', sellerIdsWithProducts)
        // Só exibe lojas que já adicionaram banner (cover_image horizontal OU vertical_banner)
        .or('cover_image.not.is.null,vertical_banner.not.is.null');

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

      const storeIds = data.map((s: any) => s.id);

      // Uma query: todas as tags de todas as lojas (evita N+1)
      const { data: allTagsData, error: tagsError } = await supabase
        .from('seller_profile_tags')
        .select('seller_profile_id, tag_value')
        .in('seller_profile_id', storeIds);

      if (tagsError) {
        console.error('Erro ao buscar tags das lojas:', tagsError);
      }

      const tagsByStoreId = new Map<string, string[]>();
      for (const row of allTagsData || []) {
        const id = (row as any).seller_profile_id;
        const value = (row as any).tag_value;
        if (!tagsByStoreId.has(id)) tagsByStoreId.set(id, []);
        tagsByStoreId.get(id)!.push(value);
      }

      const allTagValues = [...new Set((allTagsData || []).map((r: any) => r.tag_value).filter(Boolean))];
      const valueToLabel: Record<string, string> = {};
      if (allTagValues.length > 0) {
        const { data: tagsLabelsData, error: tagsLabelsError } = await supabase
          .from('seller_tags')
          .select('label, value')
          .in('value', allTagValues);

        if (tagsLabelsError) {
          console.error('Erro ao buscar labels das tags:', tagsLabelsError);
        } else {
          (tagsLabelsData || []).forEach((t: any) => {
            valueToLabel[t.value] = t.label;
          });
        }
      }

      const storesWithTags = data.map((store: any) => {
        const tagValues = tagsByStoreId.get(store.id) || [];
        const style_tags = tagValues.map((v) => valueToLabel[v] ?? v);
        const category = Array.isArray(store.category) && store.category.length > 0
          ? store.category[0]
          : store.category || undefined;
        return {
          ...store,
          category,
          style_tags,
        };
      });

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

