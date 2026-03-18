import { useQuery } from '@tanstack/react-query';
import { supabase } from '@lib/supabase';
import { resolveProductsColorSwatches } from '@lib/colors';
import type { ExploreProduct } from './use-products-explore';
import { COMPLEMENTARY_CATEGORIES } from '@constants/complementary-categories';

export type RecommendationAlgorithm =
  | 'same-seller-popularity'    // Cart drawer / checkout upsell
  | 'category-gender-price'     // PDP "Você Também Pode Gostar"
  | 'complementary-categories'  // PDP "Complete o Look"
  | 'post-purchase'             // Confirmação de pedido
  | 'trending-global';          // Fallback global

export interface RecommendedProduct extends ExploreProduct {
  total_stock?: number;
}

export interface RecommendedProductsOptions {
  algorithm: RecommendationAlgorithm;
  /** ID do produto atual (exclui da lista; resolve seller_id para same-seller) */
  productId?: string;
  /** seller_profiles.id — se não fornecido, será resolvido via productId */
  sellerId?: string;
  /** Para post-purchase: IDs dos produtos já comprados (excluir) */
  productIds?: string[];
  /** category_id para filtros de categoria (single) */
  categoryId?: string;
  /** Múltiplas categorias — usado em post-purchase quando o pedido tem itens de categorias diferentes */
  categoryIds?: string[];
  /** gender do produto (FEMININO, MASCULINO, UNISEX) */
  gender?: string;
  /** Preço base para faixa ±50% */
  price?: number;
  /** IDs adicionais para excluir da lista */
  excludeIds?: string[];
  limit?: number;
  enabled?: boolean;
}

const PRODUCT_SELECT = `
  id,
  name,
  price,
  sale_price,
  slug,
  discount_value,
  gender,
  category_id,
  seller_id,
  color_data,
  views_count,
  sales_count,
  total_stock,
  images:product_images(id, image, alt_text, is_primary, order),
  seller:seller_profiles(id, brand_name, profile_image)
`;

function buildExcludeFilter(query: ReturnType<typeof supabase.from>, ids: string[]) {
  if (ids.length === 0) return query;
  if (ids.length === 1) return query.neq('id', ids[0]);
  return query.not('id', 'in', `(${ids.join(',')})`);
}

interface RawImage {
  is_primary: boolean;
  order?: number;
  [key: string]: unknown;
}

interface RawProduct {
  images?: RawImage[];
  [key: string]: unknown;
}

function sortImages(products: RawProduct[]): RawProduct[] {
  return products.map((p) => ({
    ...p,
    images: Array.isArray(p.images)
      ? [...p.images].sort((a: RawImage, b: RawImage) => {
          if (a.is_primary && !b.is_primary) return -1;
          if (!a.is_primary && b.is_primary) return 1;
          return (a.order ?? 0) - (b.order ?? 0);
        })
      : [],
  }));
}

export function useRecommendedProducts(options: RecommendedProductsOptions) {
  const {
    algorithm,
    productId,
    sellerId,
    productIds,
    categoryId,
    categoryIds,
    gender,
    price,
    excludeIds = [],
    limit = 6,
    enabled = true,
  } = options;

  return useQuery<RecommendedProduct[]>({
    queryKey: [
      'recommended-products',
      algorithm,
      productId,
      sellerId,
      categoryId,
      categoryIds?.join(','),
      gender,
      price,
      excludeIds.join(','),
      limit,
    ],
    staleTime: 10 * 60 * 1000,
    enabled,
    queryFn: async (): Promise<RecommendedProduct[]> => {
      let query = supabase
        .from('products')
        .select(PRODUCT_SELECT)
        .eq('status', 'ACTIVE')
        .eq('is_in_stock', true);

      if (algorithm === 'same-seller-popularity') {
        let resolvedSellerId = sellerId;
        if (!resolvedSellerId && productId) {
          const { data: prod } = await supabase
            .from('products')
            .select('seller_id')
            .eq('id', productId)
            .maybeSingle();
          resolvedSellerId = prod?.seller_id;
        }
        if (!resolvedSellerId) return [];
        query = query.eq('seller_id', resolvedSellerId);

      } else if (algorithm === 'category-gender-price') {
        if (!categoryId) return [];
        query = query.eq('category_id', categoryId);
        if (gender && gender !== 'UNISEX') {
          query = query.or(`gender.eq.${gender},gender.eq.UNISEX`);
        }
        if (price) {
          query = query.gte('price', price * 0.5).lte('price', price * 1.5);
        }

      } else if (algorithm === 'complementary-categories') {
        if (!categoryId) return [];
        const complementaryIds = COMPLEMENTARY_CATEGORIES[categoryId];
        if (!complementaryIds?.length) return [];
        query = query.in('category_id', complementaryIds);

      } else if (algorithm === 'post-purchase') {
        const allCategoryIds = categoryIds?.length ? categoryIds : categoryId ? [categoryId] : [];
        if (!allCategoryIds.length) return [];
        query = allCategoryIds.length === 1
          ? query.eq('category_id', allCategoryIds[0])
          : query.in('category_id', allCategoryIds);
        if (productIds?.length) {
          query = buildExcludeFilter(query, productIds);
        }
      }
      // 'trending-global': sem filtros adicionais

      // Excluir produto atual
      if (productId) {
        query = query.neq('id', productId);
      }

      // Excluir IDs adicionais (ex: itens já no carrinho)
      if (excludeIds.length > 0) {
        query = buildExcludeFilter(query, excludeIds);
      }

      query = query
        .order('sales_count', { ascending: false })
        .order('views_count', { ascending: false })
        .limit(limit);

      const { data, error } = await query;
      if (error || !data) return [];

      const withSortedImages = sortImages(data);

      // resolveProductsColorSwatches exige seller_id e retorna Array<Array<Swatch>>
      const withSellerId = withSortedImages.map((p) => ({
        ...p,
        seller_id: (p.seller_id as string) ?? '',
      }));
      const swatches = await resolveProductsColorSwatches(withSellerId);

      return withSortedImages.map((p, i) => ({
        ...p,
        color_swatches: swatches[i]?.length ? swatches[i] : undefined,
      })) as RecommendedProduct[];
    },
  });
}
