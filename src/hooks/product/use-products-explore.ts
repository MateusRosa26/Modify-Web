import { useQuery } from '@tanstack/react-query';
import { supabase } from '@lib/supabase';

export interface ExploreProduct {
  id: string;
  name: string;
  price: number;
  sale_price?: number | null;
  slug?: string;
  discount_value?: number | null;
  images?: Array<{
    id: string;
    image: string;
    alt_text?: string;
    is_primary: boolean;
    order: number;
  }>;
  seller?: {
    id: string;
    brand_name: string | null;
    profile_image: string | null;
  };
}

interface UseProductsExploreOptions {
  page?: number;
  limit?: number;
}

export function useProductsExplore(options: UseProductsExploreOptions = {}) {
  const { page = 1, limit = 24 } = options;

  const { data, isLoading, error } = useQuery({
    queryKey: ['explore-products', page, limit],
    queryFn: async (): Promise<{ products: ExploreProduct[]; totalCount: number }> => {
      // Buscar total de produtos
      const { count } = await supabase
        .from('products')
        .select('*', { count: 'exact', head: true })
        .eq('status', 'ACTIVE')
        .eq('is_in_stock', true);

      // Buscar produtos com paginação
      const offset = (page - 1) * limit;
      const { data: products, error: productsError } = await supabase
        .from('products')
        .select(`
          id,
          name,
          price,
          sale_price,
          slug,
          discount_value,
          images:product_images(
            id,
            image,
            alt_text,
            is_primary,
            order
          ),
          seller:seller_profiles(
            id,
            brand_name,
            profile_image
          )
        `)
        .eq('status', 'ACTIVE')
        .eq('is_in_stock', true)
        .order('created_at', { ascending: false })
        .range(offset, offset + limit - 1);

      if (productsError) {
        throw new Error(`Erro ao buscar produtos: ${productsError.message}`);
      }

      // Processar e ordenar imagens
      const processedProducts = (products || []).map((product: any) => ({
        ...product,
        images: product.images?.sort((a: any, b: any) => {
          if (a.is_primary && !b.is_primary) return -1;
          if (!a.is_primary && b.is_primary) return 1;
          return (a.order || 0) - (b.order || 0);
        }) || [],
      }));

      return {
        products: processedProducts as ExploreProduct[],
        totalCount: count || 0,
      };
    },
    staleTime: 5 * 60 * 1000, // 5 minutos
    gcTime: 10 * 60 * 1000, // 10 minutos
    refetchOnWindowFocus: false,
  });

  return {
    products: data?.products || [],
    totalCount: data?.totalCount || 0,
    isLoading,
    error,
  };
}

