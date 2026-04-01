import { useQuery } from '@tanstack/react-query';
import { supabase } from '@lib/supabase';

export interface PublicStore {
  id: string;
  user_id: string | null;
  slug: string | null;
  brand_name: string | null;
  bio: string | null;
  profile_image: string | null;
  cover_image: string | null;
  banner_2: string | null;
  banner_3: string | null;
  average_rating: number;
  total_reviews: number;
  is_verified: boolean;
  is_active: boolean;
  is_accepting_orders: boolean;
  total_orders: number;
  completed_orders: number;
  category_key: string | null;
  style_tags?: string[] | null;
  category?: {
    key: string;
    label: string;
    icon: string | null;
    color: string | null;
  };
}

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function usePublicStore(storeIdOrSlug: string | null) {
  const { data: store, isLoading, error, refetch } = useQuery({
    queryKey: ['public-store', storeIdOrSlug],
    queryFn: async (): Promise<PublicStore | null> => {
      if (!storeIdOrSlug) return null;

      const isUuid = UUID_RE.test(storeIdOrSlug);
      const filterColumn = isUuid ? 'id' : 'slug';

      const { data, error: queryError } = await supabase
        .from('seller_profiles')
        .select(`
          id,
          user_id,
          slug,
          brand_name,
          bio,
          profile_image,
          cover_image,
          banner_2,
          banner_3,
          average_rating,
          total_reviews,
          is_verified,
          is_active,
          is_accepting_orders,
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
        .eq(filterColumn, storeIdOrSlug)
        .eq('is_active', true)
        .single();

      if (queryError) {
        throw new Error(`Erro ao buscar loja: ${queryError.message}`);
      }

      if (!data) {
        return null;
      }

      // Buscar tags de estilo da loja (seller_profile_tags + seller_tags para labels)
      let style_tags: string[] = [];
      const { data: tagsData, error: tagsError } = await supabase
        .from('seller_profile_tags')
        .select('tag_value')
        .eq('seller_profile_id', data.id);

      if (!tagsError && tagsData && tagsData.length > 0) {
        const tagValues = tagsData.map((t: any) => t.tag_value);
        const { data: tagsLabelsData, error: labelsError } = await supabase
          .from('seller_tags')
          .select('label, value')
          .in('value', tagValues);

        if (!labelsError && tagsLabelsData && tagsLabelsData.length > 0) {
          style_tags = tagsLabelsData.map((t: any) => t.label);
        } else {
          style_tags = tagValues;
        }
      }

      // Transformar category de array para objeto único
      const storeData = {
        ...data,
        category: Array.isArray(data.category) && data.category.length > 0 
          ? data.category[0] 
          : data.category || undefined,
        style_tags
      } as PublicStore;

      return storeData;
    },
    enabled: !!storeIdOrSlug,
    staleTime: 5 * 60 * 1000, // 5 minutos
    gcTime: 30 * 60 * 1000, // 30 minutos
  });

  return {
    store,
    isLoading,
    error,
    refetch,
  };
}

