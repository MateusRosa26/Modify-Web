import { useQuery } from '@tanstack/react-query';
import { supabase } from '@lib/supabase';

export type HomepageProduct = {
  id: string;
  name: string;
  description: string;
  price: number;
  sale_price?: number | null;
  status: string;
  is_featured?: boolean;
  sales_count?: number;
  views_count?: number;
  favorites_count?: number;
  slug?: string;
  seller_id: string;
  category_id?: string;
  subcategory_id?: string;
  gender?: string;
  discount_type?: string | null;
  discount_value?: number | null;
  discount_valid_until?: string | null;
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
  category?: {
    id: string;
    name: string;
    slug: string;
  };
};

export type ProductSection = 'trending' | 'new' | 'promotions' | 'featured';

interface UseHomepageProductsOptions {
  section: ProductSection;
  limit?: number;
}

export function useHomepageProducts(options: UseHomepageProductsOptions) {
  const { section, limit = 20 } = options;

  const { data: products = [], isLoading, error, refetch } = useQuery({
    queryKey: ['homepage-products', section, limit],
    queryFn: async (): Promise<HomepageProduct[]> => {
      let query = supabase
        .from('products')
        .select(`
          id,
          name,
          description,
          price,
          sale_price,
          status,
          is_featured,
          sales_count,
          views_count,
          favorites_count,
          slug,
          seller_id,
          category_id,
          subcategory_id,
          gender,
          discount_type,
          discount_value,
          discount_valid_until,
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
          ),
          product_categories!category_id(
            id,
            name,
            slug
          )
        `)
        .eq('status', 'ACTIVE')
        .eq('is_in_stock', true);

      // Aplicar filtros específicos por seção
      switch (section) {
        case 'trending':
          // Produtos mais vendidos ou mais visualizados
          query = query
            .order('sales_count', { ascending: false })
            .order('views_count', { ascending: false });
          break;
        
        case 'new':
          // Produtos mais recentes
          query = query.order('created_at', { ascending: false });
          break;
        
        case 'promotions':
          // Produtos com desconto ativo
          query = query
            .not('discount_type', 'is', null)
            .not('discount_value', 'is', null)
            .gte('discount_valid_until', new Date().toISOString())
            .order('discount_value', { ascending: false });
          break;
        
        case 'featured':
          // Produtos em destaque
          query = query
            .eq('is_featured', true)
            .order('created_at', { ascending: false });
          break;
      }

      query = query.limit(limit);

      const { data, error: queryError } = await query;

      if (queryError) {
        throw new Error(`Erro ao buscar produtos: ${queryError.message}`);
      }

      if (!data) {
        return [];
      }

      // Processar e formatar os dados
      return data.map((product: any) => ({
        ...product,
        images: product.images?.sort((a: any, b: any) => {
          // Ordenar por is_primary primeiro, depois por order
          if (a.is_primary && !b.is_primary) return -1;
          if (!a.is_primary && b.is_primary) return 1;
          return (a.order || 0) - (b.order || 0);
        }) || [],
      })) as HomepageProduct[];
    },
    staleTime: 5 * 60 * 1000, // 5 minutos
    gcTime: 10 * 60 * 1000, // 10 minutos
    refetchOnWindowFocus: false,
  });

  return {
    products,
    isLoading,
    error,
    refetch,
  };
}

