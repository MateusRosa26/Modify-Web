import { useQuery } from '@tanstack/react-query';
import { supabase } from '@lib/supabase';
import { ensureAutoSectionsFromProductCategories } from './ensure-auto-sections';

export interface PublicStoreSection {
  id: string;
  seller_id: string;
  name: string;
  slug: string;
  section_type: 'AUTO' | 'MANUAL' | 'FILTER';
  is_active: boolean;
  sort_order: number;
  display_limit: number | null;
  product_count?: number;
}

export function usePublicStoreSections(sellerId: string | null) {
  const { data: sections = [], isLoading, error, refetch } = useQuery({
    queryKey: ['public-store-sections', sellerId],
    queryFn: async (): Promise<PublicStoreSection[]> => {
      if (!sellerId) return [];

      // Buscar seções visíveis (is_active = true significa visível)
      let sectionsData: PublicStoreSection[] | null = null;
      let sectionsError: Error | null = null;

      const result = await supabase
        .from('seller_store_sections')
        .select('*')
        .eq('seller_id', sellerId)
        .eq('is_active', true)
        .order('sort_order', { ascending: true })
        .order('created_at', { ascending: false });

      sectionsError = result.error as Error | null;
      sectionsData = result.data as PublicStoreSection[] | null;

      if (sectionsError) {
        throw new Error(`Erro ao buscar seções: ${sectionsError.message}`);
      }

      // Se não há seções, criar automaticamente a partir das categorias dos produtos
      if (!sectionsData || sectionsData.length === 0) {
        await ensureAutoSectionsFromProductCategories(sellerId);
        const retry = await supabase
          .from('seller_store_sections')
          .select('*')
          .eq('seller_id', sellerId)
          .eq('is_active', true)
          .order('sort_order', { ascending: true })
          .order('created_at', { ascending: false });
        if (!retry.error) {
          sectionsData = retry.data as PublicStoreSection[];
        }
      }

      if (!sectionsData) {
        return [];
      }

      // Processar contagem de produtos
      const sectionsWithCount = await Promise.all(
        sectionsData.map(async (section) => {
          let productCount = 0;

          if (section.section_type === 'AUTO') {
            // Para seções automáticas, contar produtos pela categoria
            const { data: categories } = await supabase
              .from('product_categories')
              .select('id')
              .eq('name', section.name);

            if (categories && categories.length > 0) {
              const category = categories[0];
              const { count } = await supabase
                .from('products')
                .select('*', { count: 'exact', head: true })
                .eq('seller_id', sellerId)
                .eq('category_id', category.id)
                .eq('status', 'ACTIVE');

              productCount = count || 0;
            }
          } else {
            // Para seções manuais, contar produtos na tabela de relacionamento
            const { count } = await supabase
              .from('seller_store_section_products')
              .select('*', { count: 'exact', head: true })
              .eq('section_id', section.id);

            productCount = count || 0;
          }

          return {
            ...section,
            product_count: productCount,
          };
        })
      );

      // Filtrar apenas seções com produtos
      return sectionsWithCount.filter(section => (section.product_count || 0) > 0);
    },
    enabled: !!sellerId,
    staleTime: 5 * 60 * 1000, // 5 minutos
    gcTime: 30 * 60 * 1000, // 30 minutos
  });

  return {
    sections,
    isLoading,
    error,
    refetch,
  };
}

