import { useQuery } from '@tanstack/react-query';
import { supabase } from '@lib/supabase';

export interface SellerTag {
  id: string;
  label: string;
  value: string;
  color: string;
  background_color: string;
}

/**
 * Hook para buscar tags de lojas que têm pelo menos uma loja correspondente ativa.
 * Retorna apenas as tags que têm lojas associadas.
 */
export function useStoreTagsFilter() {
  const { data: tags = [], isLoading, error } = useQuery({
    queryKey: ['store-tags-filter'],
    queryFn: async (): Promise<SellerTag[]> => {
      // Primeiro, buscar todas as lojas ativas
      const { data: activeStores, error: storesError } = await supabase
        .from('seller_profiles')
        .select('id')
        .eq('is_active', true)
        .eq('is_accepting_orders', true);

      if (storesError) {
        console.error('Erro ao buscar lojas ativas:', storesError);
        throw new Error(`Erro ao buscar lojas: ${storesError.message}`);
      }

      if (!activeStores || activeStores.length === 0) {
        return [];
      }

      const storeIds = activeStores.map(store => store.id);

      // Buscar tags dessas lojas
      const { data: tagsWithStores, error: tagsError } = await supabase
        .from('seller_profile_tags')
        .select('tag_value')
        .in('seller_profile_id', storeIds);

      if (tagsError) {
        console.error('Erro ao buscar tags com lojas:', tagsError);
        throw new Error(`Erro ao buscar tags: ${tagsError.message}`);
      }

      // Obter valores únicos de tags que têm lojas
      const uniqueTagValues = new Set<string>();
      tagsWithStores?.forEach((item: any) => {
        if (item.tag_value) {
          uniqueTagValues.add(item.tag_value);
        }
      });

      if (uniqueTagValues.size === 0) {
        return [];
      }

      // Buscar detalhes das tags (label, color, etc) da tabela seller_tags
      const { data: tagsData, error: tagsDetailsError } = await supabase
        .from('seller_tags')
        .select('id, label, value, color, background_color')
        .in('value', Array.from(uniqueTagValues))
        .order('label');

      if (tagsDetailsError) {
        console.error('Erro ao buscar detalhes das tags:', tagsDetailsError);
        throw new Error(`Erro ao buscar detalhes das tags: ${tagsDetailsError.message}`);
      }

      return (tagsData || []) as SellerTag[];
    },
    staleTime: 10 * 60 * 1000, // 10 minutos
    gcTime: 30 * 60 * 1000, // 30 minutos
    refetchOnWindowFocus: false,
  });

  return {
    tags,
    isLoading,
    error,
  };
}

