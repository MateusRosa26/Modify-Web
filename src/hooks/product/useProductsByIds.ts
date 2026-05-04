import { useQuery } from '@tanstack/react-query';
import { supabase } from '@lib/supabase';

export interface ProductSummary {
  id: string;
  name: string;
  slug: string;
  price: number;
  sale_price: number | null;
  seller_id: string;
  category_id: string | null;
  total_stock: number;
  average_rating: number | null;
  // Adicione campos extras conforme o ProductCard precisar
}

export function useProductsByIds(ids: string[], enabled = true) {
  return useQuery({
    queryKey: ['products-by-ids', [...ids].sort()],
    queryFn: async () => {
      if (ids.length === 0) return [];
      const { data, error } = await supabase
        .from('products')
        .select('id, name, slug, price, sale_price, seller_id, category_id, total_stock, average_rating, color_data, color_images, status, is_in_stock')
        .in('id', ids)
        .eq('status', 'ACTIVE');
      if (error) throw error;

      // Re-ordena conforme array original (Supabase IN não preserva ordem)
      const idMap = new Map(data!.map(p => [p.id, p]));
      return ids.map(id => idMap.get(id)).filter(Boolean) as typeof data;
    },
    enabled: enabled && ids.length > 0,
    staleTime: 5 * 60_000,
  });
}
