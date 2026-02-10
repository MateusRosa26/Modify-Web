import { useQuery } from '@tanstack/react-query';
import { supabase } from '@lib/supabase';

export interface PublicStoreSection {
  id: string;
  seller_id: string;
  name: string;
  slug: string;
  section_type: 'AUTO' | 'MANUAL' | 'FILTER';
  category_id?: string | null;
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
      const { data: sectionsData, error: sectionsError } = await supabase
        .from('seller_store_sections')
        .select('*')
        .eq('seller_id', sellerId)
        .eq('is_active', true)
        .order('sort_order', { ascending: true })
        .order('created_at', { ascending: false });

      if (sectionsError) {
        throw new Error(`Erro ao buscar seções: ${sectionsError.message}`);
      }

      if (!sectionsData) {
        return [];
      }

      // Processar contagem de produtos
      const sectionsWithCount = await Promise.all(
        sectionsData.map(async (section) => {
          let productCount = 0;

          // SEMPRE verificar primeiro se há produtos na tabela de relacionamento
          // Isso funciona tanto para seções MANUAL quanto AUTO (quando reordenadas)
          const { count: manualCount } = await supabase
            .from('seller_store_section_products')
            .select('*', { count: 'exact', head: true })
            .eq('section_id', section.id);

          if (manualCount && manualCount > 0) {
            // Se houver produtos na tabela de relacionamento, usar essa contagem
            productCount = manualCount;
          } else if (section.section_type === 'AUTO') {
            // Para seções AUTO: usar category_id quando existir; senão fallback por nome da categoria
            const categoryId = section.category_id;
            if (categoryId) {
              const { count } = await supabase
                .from('products')
                .select('*', { count: 'exact', head: true })
                .eq('seller_id', sellerId)
                .eq('category_id', categoryId)
                .eq('status', 'ACTIVE');
              productCount = count || 0;
            } else {
              const { data: categories } = await supabase
                .from('product_categories')
                .select('id')
                .eq('name', section.name);
              if (categories && categories.length > 0) {
                const { count } = await supabase
                  .from('products')
                  .select('*', { count: 'exact', head: true })
                  .eq('seller_id', sellerId)
                  .eq('category_id', categories[0].id)
                  .eq('status', 'ACTIVE');
                productCount = count || 0;
              }
            }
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

