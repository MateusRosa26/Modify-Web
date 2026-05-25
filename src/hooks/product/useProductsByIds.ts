import { useQuery } from '@tanstack/react-query';
import { supabase } from '@lib/supabase';
import { resolveProductsColorSwatches } from '@lib/colors';

const SELECT = `
  id,
  name,
  slug,
  short_id,
  price,
  sale_price,
  discount_value,
  genders,
  primary_gender,
  seller_id,
  category_id,
  total_stock,
  is_in_stock,
  status,
  average_rating,
  color_data,
  color_images,
  views_count,
  sales_count,
  categories:category_id(slug, gender),
  subcategories:product_subcategories!subcategory_id(slug),
  images:product_images(id, image, alt_text, is_primary, order),
  seller:seller_profiles(id, slug, brand_name, profile_image)
`;

interface RawImage {
  is_primary?: boolean;
  order?: number;
  [key: string]: unknown;
}

export function useProductsByIds(ids: string[], enabled = true) {
  return useQuery({
    queryKey: ['products-by-ids', [...ids].sort()],
    queryFn: async () => {
      if (ids.length === 0) return [];
      const { data, error } = await supabase
        .from('products')
        .select(SELECT)
        .in('id', ids)
        .eq('status', 'ACTIVE');
      if (error) throw error;

      // Ordena imagens (primary primeiro, depois por order) e re-ordena
      // produtos conforme array de ids original (IN não preserva ordem).
      const sorted = (data ?? []).map(p => {
        const raw = (p as unknown as { images?: RawImage[] }).images;
        const images = Array.isArray(raw)
          ? [...raw].sort((a, b) => {
              if (a.is_primary && !b.is_primary) return -1;
              if (!a.is_primary && b.is_primary) return 1;
              return (a.order ?? 0) - (b.order ?? 0);
            })
          : [];
        return { ...p, images };
      });

      // Resolve color_swatches em batch (nome + hex) — sem isso o ProductCard
      // cai no fallback local getColorHexByName e mostra cores erradas.
      const withSellerId = sorted.map(p => ({
        ...p,
        seller_id: ((p as { seller_id?: string }).seller_id ?? '') as string,
      }));
      const swatches = await resolveProductsColorSwatches(withSellerId);

      const withSwatches = sorted.map((p, i) => ({
        ...p,
        color_swatches: swatches[i]?.length ? swatches[i] : undefined,
      }));

      const idMap = new Map(withSwatches.map(p => [(p as { id: string }).id, p]));
      return ids.map(id => idMap.get(id)).filter(Boolean) as typeof withSwatches;
    },
    enabled: enabled && ids.length > 0,
    staleTime: 5 * 60_000,
  });
}
