import { useQuery } from '@tanstack/react-query';
import { supabase } from '@lib/supabase';
import { ensureAutoSectionsFromProductCategories } from '@hooks/store/ensure-auto-sections';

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

/** IDs de produtos que estão em alguma seção do vendedor (para fallback: seções AUTO só mostram "sem seção") */
async function getProductIdsInSections(sellerId: string): Promise<string[]> {
  const { data: sectionRows } = await supabase
    .from('seller_store_sections')
    .select('id')
    .eq('seller_id', sellerId);
  const sectionIds = (sectionRows || []).map((r) => r.id);
  if (sectionIds.length === 0) return [];

  const { data: linkRows } = await supabase
    .from('seller_store_section_products')
    .select('product_id')
    .in('section_id', sectionIds);
  return [...new Set((linkRows || []).map((r) => r.product_id).filter(Boolean))];
}

export function usePublicStoreSections(sellerId: string | null) {
  const { data: sections = [], isLoading, error, refetch } = useQuery({
    queryKey: ['public-store-sections', sellerId],
    queryFn: async (): Promise<PublicStoreSection[]> => {
      if (!sellerId) return [];

      // Garantir seções AUTO por categoria (fallback: produtos sem seção aparecem por categoria)
      await ensureAutoSectionsFromProductCategories(sellerId).catch((err) => {
        console.error('[ensureAutoSections] Falha ao criar seções automáticas:', err);
      });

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

      const productIdsInSections = await getProductIdsInSections(sellerId);

      /** Para seção AUTO: id da categoria (por category_id ou por nome). */
      const getCategoryIdForAutoSection = async (section: { category_id?: string | null; name: string }): Promise<string | null> => {
        if (section.category_id) return section.category_id;
        const { data: cat } = await supabase.from('product_categories').select('id').eq('name', section.name).limit(1);
        return cat?.[0]?.id ?? null;
      };

      // Processar contagem de produtos
      const sectionsWithCount = await Promise.all(
        sectionsData.map(async (section) => {
          let productCount = 0;

          const { count: manualCount } = await supabase
            .from('seller_store_section_products')
            .select('*', { count: 'exact', head: true })
            .eq('section_id', section.id);

          if (manualCount && manualCount > 0 && section.section_type !== 'AUTO') {
            productCount = manualCount;
          } else if (manualCount && manualCount > 0 && section.section_type === 'AUTO') {
            const categoryId = await getCategoryIdForAutoSection(section);
            productCount = manualCount;
            if (categoryId) {
              let cq = supabase.from('products').select('*', { count: 'exact', head: true })
                .eq('seller_id', sellerId)
                .eq('category_id', categoryId)
                .eq('status', 'ACTIVE');
              if (productIdsInSections.length > 0) {
                const excluded = productIdsInSections.map((id) => `"${id}"`).join(',');
                cq = cq.not('id', 'in', `(${excluded})`);
              }
              const { count: fallbackCount } = await cq;
              productCount = manualCount + (fallbackCount || 0);
            }
          } else if (section.section_type === 'AUTO') {
            const categoryId = await getCategoryIdForAutoSection(section);
            if (categoryId) {
              let countQuery = supabase
                .from('products')
                .select('*', { count: 'exact', head: true })
                .eq('seller_id', sellerId)
                .eq('category_id', categoryId)
                .eq('status', 'ACTIVE');
              if (productIdsInSections.length > 0) {
                const excluded = productIdsInSections.map((id) => `"${id}"`).join(',');
                countQuery = countQuery.not('id', 'in', `(${excluded})`);
              }
              const { count } = await countQuery;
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

      const filtered = sectionsWithCount.filter((s) => (s.product_count || 0) > 0);

      // Nome atual da categoria para seções AUTO com category_id (exibir nome após renomeação)
      const categoryIdsToResolve = [...new Set(filtered.filter((s) => s.section_type === 'AUTO' && s.category_id).map((s) => s.category_id as string))];
      const categoryNamesById: Record<string, string> = {};
      if (categoryIdsToResolve.length > 0) {
        const { data: catList } = await supabase.from('product_categories').select('id, name').in('id', categoryIdsToResolve);
        (catList || []).forEach((c: { id: string; name: string }) => { categoryNamesById[c.id] = c.name; });
      }

      return filtered.map((section) =>
        section.section_type === 'AUTO' && section.category_id && categoryNamesById[section.category_id]
          ? { ...section, name: categoryNamesById[section.category_id] }
          : section
      );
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

