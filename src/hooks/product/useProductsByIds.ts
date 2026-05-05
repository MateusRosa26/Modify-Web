import { useQuery } from '@tanstack/react-query';
import { supabase } from '@lib/supabase';

const SELECT = `
  id,
  name,
  slug,
  short_id,
  price,
  sale_price,
  discount_value,
  gender,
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
      const idMap = new Map(sorted.map(p => [(p as { id: string }).id, p]));
      return ids.map(id => idMap.get(id)).filter(Boolean) as typeof sorted;
    },
    enabled: enabled && ids.length > 0,
    staleTime: 5 * 60_000,
  });
}
