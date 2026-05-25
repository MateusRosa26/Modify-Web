import { useQuery } from '@tanstack/react-query';
import { supabase } from '@lib/supabase';
import { resolveProductsColorSwatches } from '@lib/colors';

export interface PublicSectionProduct {
  id: string;
  name: string;
  price: number;
  sale_price: number | null;
  slug: string | null;
  discount_type: string | null;
  discount_value: number | null;
  category_id: string | null;
  subcategory_id: string | null;
  genders: ('FEMININO' | 'MASCULINO')[] | null;
  primary_gender: 'FEMININO' | 'MASCULINO' | null;
  size_data: string[] | null;
  /** Material e qualidade vêm de product_quality; usado para filtros material e qualidade */
  quality?: Array<{ id: string; fabric_id: string | null; quality_level_id: string | null }>;
  color_data?: string[] | { colors?: string[] } | null;
  /** Cores com hex (preenchido após resolver color_data). */
  color_swatches?: Array<{ name: string; hexCode: string }>;
  created_at?: string | null;
  images: Array<{
    id: string;
    image: string;
    alt_text: string | null;
    is_primary: boolean;
    order: number;
  }>;
}

export function usePublicSectionProducts(sectionId: string | null, sellerId: string | null) {
  const { data: products = [], isLoading, error, refetch } = useQuery({
    queryKey: ['public-section-products', sectionId, sellerId],
    queryFn: async (): Promise<PublicSectionProduct[]> => {
      if (!sectionId || !sellerId) return [];

      // Buscar informações da seção
      const { data: section, error: sectionError } = await supabase
        .from('seller_store_sections')
        .select('section_type, name, seller_id, category_id')
        .eq('id', sectionId)
        .single();

      if (sectionError || !section) {
        return [];
      }

      // Verificar primeiro se há produtos na tabela de relacionamento
      const { data: manualOrderProducts } = await supabase
        .from('seller_store_section_products')
        .select(`
          *,
          product:products(
            id,
            name,
            price,
            sale_price,
            slug,
            short_id,
            discount_type,
            discount_value,
            category_id,
            subcategory_id,
            genders,
            primary_gender,
            categories:category_id(slug, gender),
            subcategories:product_subcategories!subcategory_id(slug),
            size_data,
            color_data,
            status,
            created_at,
            quality:product_quality(id, fabric_id, quality_level_id),
            product_images(
              id,
              image,
              alt_text,
              is_primary,
              order
            )
          )
        `)
        .eq('section_id', sectionId)
        .order('sort_order', { ascending: true })
        .order('created_at', { ascending: false });

      // Se houver produtos na tabela de relacionamento, usar eles
      if (manualOrderProducts && manualOrderProducts.length > 0) {
        const validProducts = manualOrderProducts
          .filter((item: any) => item && item.product !== null && item.product !== undefined && item.product.status === 'ACTIVE')
          .map((item: any) => ({
            id: item.product.id,
            name: item.product.name,
            price: item.product.price,
            sale_price: item.product.sale_price,
            slug: item.product.slug,
            short_id: item.product.short_id ?? null,
            discount_type: item.product.discount_type,
            discount_value: item.product.discount_value,
            category_id: item.product.category_id ?? null,
            subcategory_id: item.product.subcategory_id ?? null,
            genders: item.product.genders ?? null,
            primary_gender: item.product.primary_gender ?? null,
            categories: item.product.categories ?? null,
            subcategories: item.product.subcategories ?? null,
            size_data: Array.isArray(item.product.size_data) ? item.product.size_data : null,
            quality: (() => {
              const pq = item.product.quality;
              return Array.isArray(pq) ? pq : (pq ? [pq] : []);
            })(),
            color_data: item.product.color_data ?? null,
            created_at: item.product.created_at ?? null,
            images: (item.product.product_images || []).sort((a: any, b: any) => {
              if (a.is_primary) return -1;
              if (b.is_primary) return 1;
              return a.order - b.order;
            }),
          })) as PublicSectionProduct[];

        // Resolver color_data (IDs) para color_swatches (nome + hex)
        const withSellerId = validProducts.map((p) => ({ ...p, seller_id: sellerId }));
        const swatches = await resolveProductsColorSwatches(withSellerId);
        validProducts.forEach((p, i) => {
          p.color_swatches = swatches[i]?.length ? swatches[i] : undefined;
        });

        // Seção AUTO com vínculos manuais: acrescentar fallback (produtos da categoria sem seção)
        if (section.section_type === 'AUTO') {
          const manualIds = new Set(validProducts.map((p) => p.id));
          let categoryId: string | null = section.category_id ?? null;
          if (!categoryId) {
            const { data: categories } = await supabase.from('product_categories').select('id').eq('name', section.name);
            categoryId = categories?.[0]?.id ?? null;
          }
          if (categoryId) {
            const { data: sectionRows } = await supabase
              .from('seller_store_sections')
              .select('id')
              .eq('seller_id', sellerId);
            const sectionIds = (sectionRows || []).map((r: { id: string }) => r.id);
            let productIdsInSections: string[] = [];
            if (sectionIds.length > 0) {
              const { data: linkRows } = await supabase
                .from('seller_store_section_products')
                .select('product_id')
                .in('section_id', sectionIds);
              productIdsInSections = [...new Set((linkRows || []).map((r: { product_id: string }) => r.product_id).filter(Boolean))];
            }
            let fallbackQuery = supabase
              .from('products')
              .select(`
                id, name, price, sale_price, slug, short_id, discount_type, discount_value,
                category_id, subcategory_id, genders, primary_gender, size_data, color_data, status, created_at,
                categories:category_id(slug, gender),
                subcategories:product_subcategories!subcategory_id(slug),
                quality:product_quality(id, fabric_id, quality_level_id),
                product_images(id, image, alt_text, is_primary, order)
              `)
              .eq('seller_id', sellerId)
              .eq('category_id', categoryId)
              .eq('status', 'ACTIVE')
              .order('created_at', { ascending: false });
            if (productIdsInSections.length > 0) {
              const excluded = productIdsInSections.map((id) => `"${id}"`).join(',');
              fallbackQuery = fallbackQuery.not('id', 'in', `(${excluded})`);
            }
            const { data: fallbackData } = await fallbackQuery;
            const fallbackOnly = (fallbackData || []).filter((p) => !manualIds.has(p.id));
            const fallbackMapped = fallbackOnly.map((product: any) => ({
              id: product.id,
              name: product.name,
              price: product.price,
              sale_price: product.sale_price,
              slug: product.slug,
              short_id: product.short_id ?? null,
              discount_type: product.discount_type,
              discount_value: product.discount_value,
              category_id: product.category_id ?? null,
              subcategory_id: product.subcategory_id ?? null,
              genders: product.genders ?? null,
              primary_gender: product.primary_gender ?? null,
              categories: product.categories ?? null,
              subcategories: product.subcategories ?? null,
              size_data: Array.isArray(product.size_data) ? product.size_data : null,
              quality: Array.isArray(product.quality) ? product.quality : (product.quality ? [product.quality] : []),
              color_data: product.color_data ?? null,
              created_at: product.created_at ?? null,
              images: (product.product_images || []).sort((a: any, b: any) =>
                (a.is_primary ? -1 : b.is_primary ? 1 : a.order - b.order),
              ),
            })) as PublicSectionProduct[];
            const withSellerIdFallback = fallbackMapped.map((p) => ({ ...p, seller_id: sellerId }));
            const swatchesFallback = await resolveProductsColorSwatches(withSellerIdFallback);
            fallbackMapped.forEach((p, i) => {
              p.color_swatches = swatchesFallback[i]?.length ? swatchesFallback[i] : undefined;
            });
            validProducts.push(...fallbackMapped);
          }
        }

        // Aplicar display_limit se existir
        const sectionData = await supabase
          .from('seller_store_sections')
          .select('display_limit')
          .eq('id', sectionId)
          .single();

        const displayLimit = sectionData.data?.display_limit;
        if (displayLimit && displayLimit > 0) {
          return validProducts.slice(0, displayLimit);
        }

        return validProducts;
      }

      // Seção AUTO sem vínculos: produtos ativos dessa categoria que NÃO estão em nenhuma seção (category_id ou fallback por nome)
      if (section.section_type === 'AUTO') {
        let categoryId: string | null = section.category_id ?? null;
        if (!categoryId) {
          const { data: categories } = await supabase.from('product_categories').select('id').eq('name', section.name);
          categoryId = categories?.[0]?.id ?? null;
        }
        if (!categoryId) {
          return [];
        }

        // Produtos que já estão em alguma seção do vendedor (não entram no fallback)
        const { data: sectionRows } = await supabase
          .from('seller_store_sections')
          .select('id')
          .eq('seller_id', sellerId);
        const sectionIds = (sectionRows || []).map((r: { id: string }) => r.id);
        let productIdsInSections: string[] = [];
        if (sectionIds.length > 0) {
          const { data: linkRows } = await supabase
            .from('seller_store_section_products')
            .select('product_id')
            .in('section_id', sectionIds);
          productIdsInSections = [...new Set((linkRows || []).map((r: { product_id: string }) => r.product_id).filter(Boolean))];
        }

        let query = supabase
          .from('products')
          .select(`
            id,
            name,
            price,
            sale_price,
            slug,
            short_id,
            discount_type,
            discount_value,
            category_id,
            subcategory_id,
            genders,
            primary_gender,
            size_data,
            color_data,
            status,
            created_at,
            categories:category_id(slug, gender),
            subcategories:product_subcategories!subcategory_id(slug),
            quality:product_quality(id, fabric_id, quality_level_id),
            product_images(
              id,
              image,
              alt_text,
              is_primary,
              order
            )
          `)
          .eq('seller_id', sellerId)
          .eq('category_id', categoryId)
          .eq('status', 'ACTIVE')
          .order('created_at', { ascending: false });

        if (productIdsInSections.length > 0) {
          const excluded = productIdsInSections.map((id) => `"${id}"`).join(',');
          query = query.not('id', 'in', `(${excluded})`);
        }

        // Aplicar display_limit se existir
        const sectionData = await supabase
          .from('seller_store_sections')
          .select('display_limit')
          .eq('id', sectionId)
          .single();

        const displayLimit = sectionData.data?.display_limit;
        if (displayLimit && displayLimit > 0) {
          query = query.limit(displayLimit);
        }

        const { data: productsData, error: productsError } = await query;

        if (productsError) {
          throw new Error(`Erro ao buscar produtos: ${productsError.message}`);
        }

        const mapped = (productsData || []).map((product) => ({
          id: product.id,
          name: product.name,
          price: product.price,
          sale_price: product.sale_price,
          slug: product.slug,
          short_id: (product as any).short_id ?? null,
          discount_type: product.discount_type,
          discount_value: product.discount_value,
          category_id: product.category_id ?? null,
          subcategory_id: product.subcategory_id ?? null,
          genders: product.genders ?? null,
          primary_gender: product.primary_gender ?? null,
          categories: (product as any).categories ?? null,
          subcategories: (product as any).subcategories ?? null,
          size_data: Array.isArray(product.size_data) ? product.size_data : null,
          quality: (() => {
            const pq = product.quality;
            return Array.isArray(pq) ? pq : (pq ? [pq] : []);
          })(),
          color_data: product.color_data ?? null,
          created_at: product.created_at ?? null,
          images: (product.product_images || []).sort((a: any, b: any) => {
            if (a.is_primary) return -1;
            if (b.is_primary) return 1;
            return a.order - b.order;
          }),
        })) as PublicSectionProduct[];

        // Resolver color_data (IDs) para color_swatches (nome + hex)
        const withSellerId = mapped.map((p) => ({ ...p, seller_id: sellerId }));
        const swatches = await resolveProductsColorSwatches(withSellerId);
        mapped.forEach((p, i) => {
          p.color_swatches = swatches[i]?.length ? swatches[i] : undefined;
        });

        return mapped;
      }

      // Seção MANUAL sem produtos - retornar vazio
      return [];
    },
    enabled: !!sectionId && !!sellerId,
    staleTime: 5 * 60 * 1000, // 5 minutos
    gcTime: 30 * 60 * 1000, // 30 minutos
  });

  return {
    products,
    isLoading,
    error,
    refetch,
  };
}

