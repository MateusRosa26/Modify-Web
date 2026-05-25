import { useMemo } from 'react';
import { useQuery } from '@tanstack/react-query';
import { supabase } from '@lib/supabase';
import { resolveProductsColorSwatches } from '@lib/colors';
import type { RecommendedProduct } from './recommended-products';

export const RECENTLY_VIEWED_KEY = 'modify_recently_viewed';
const MAX_STORED = 12;

/** Registra uma visualização de produto no localStorage. Chamar na montagem do ProductDetailsPage. */
export function trackRecentlyViewed(productId: string): void {
  try {
    const stored = localStorage.getItem(RECENTLY_VIEWED_KEY);
    const ids: string[] = stored ? JSON.parse(stored) : [];
    const filtered = ids.filter((id) => id !== productId);
    filtered.unshift(productId);
    localStorage.setItem(RECENTLY_VIEWED_KEY, JSON.stringify(filtered.slice(0, MAX_STORED)));
  } catch {
    // ignora erros de localStorage (modo privado / quota)
  }
}

export function useRecentlyViewed(options: { limit?: number } = {}) {
  const { limit = 6 } = options;

  const ids = useMemo<string[]>(() => {
    try {
      const stored = localStorage.getItem(RECENTLY_VIEWED_KEY);
      return stored ? (JSON.parse(stored) as string[]).slice(0, limit) : [];
    } catch {
      return [];
    }
  }, [limit]);

  const { data: products = [], isLoading } = useQuery<RecommendedProduct[]>({
    queryKey: ['recently-viewed', ids],
    staleTime: 5 * 60 * 1000,
    enabled: ids.length > 0,
    queryFn: async (): Promise<RecommendedProduct[]> => {
      const { data } = await supabase
        .from('products')
        .select(`
          id, name, price, sale_price, slug, short_id, genders, primary_gender, discount_value, color_data, total_stock,
          categories:category_id(slug, gender),
          subcategories:product_subcategories!subcategory_id(slug),
          images:product_images(id, image, alt_text, is_primary, order),
          seller:seller_profiles(id, slug, brand_name, profile_image)
        `)
        .in('id', ids)
        .eq('status', 'ACTIVE')
        .eq('is_in_stock', true);

      if (!data) return [];

      interface RawImage { is_primary: boolean; order?: number; [key: string]: unknown }
      interface RawProduct { id: string; seller_id?: string; images?: RawImage[]; [key: string]: unknown }

      // Preservar ordem de visualização (mais recente primeiro)
      const sortedById = ids
        .map((id) => (data as RawProduct[]).find((p) => p.id === id))
        .filter((p): p is RawProduct => !!p);

      const withSortedImages = sortedById.map((p) => ({
        ...p,
        images: Array.isArray(p.images)
          ? [...p.images].sort((a: RawImage, b: RawImage) => {
              if (a.is_primary && !b.is_primary) return -1;
              if (!a.is_primary && b.is_primary) return 1;
              return (a.order ?? 0) - (b.order ?? 0);
            })
          : [],
      }));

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

  return { recentlyViewed: products, isLoading, hasViewed: ids.length > 0 };
}
