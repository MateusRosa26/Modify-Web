import { useQuery } from '@tanstack/react-query';
import { supabase } from '@lib/supabase';
import { resolveProductsColorSwatches } from '@lib/colors';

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
  total_favorites_count?: number;
  slug?: string;
  short_id?: string | null;
  seller_id: string;
  category_id?: string;
  color_data?: string[] | { colors?: string[] } | null;
  subcategory_id?: string;
  genders?: string[] | null;
  primary_gender?: string | null;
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
    slug?: string | null;
    brand_name: string | null;
    profile_image: string | null;
  };
  categories?: {
    id: string;
    name: string;
    slug: string;
    gender?: string;
  } | null;
  subcategories?: {
    id: string;
    name: string;
    slug: string;
  } | null;
  /** Cores com hex (preenchido após resolver color_data). */
  color_swatches?: Array<{ name: string; hexCode: string }>;
};

export type ProductSection = 'trending' | 'new' | 'promotions' | 'featured';

interface UseHomepageProductsOptions {
  section: ProductSection;
  limit?: number;
  /** Se false, a query não é executada (útil para carregamento sob demanda). */
  enabled?: boolean;
}

export function useHomepageProducts(options: UseHomepageProductsOptions) {
  const { section, limit = 20, enabled = true } = options;

  const { data: products = [], isLoading, error, refetch } = useQuery({
    queryKey: ['homepage-products', section, limit],
    enabled,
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
          total_favorites_count,
          slug,
          short_id,
          seller_id,
          category_id,
          subcategory_id,
          color_data,
          genders,
          primary_gender,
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
          seller:seller_profiles!inner(
            id,
            slug,
            brand_name,
            profile_image
          ),
          categories:category_id(
            id,
            name,
            slug
          ),
          subcategories:product_subcategories!subcategory_id(
            id,
            name,
            slug
          )
        `)
        .eq('status', 'ACTIVE')
        .eq('is_in_stock', true)
        .eq('seller.hidden_from_homepage', false);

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
          // Buscar produtos que têm sale_price não nulo
          // Filtrar no código os que têm sale_price < price
          // E se tiver discount_valid_until, deve ser NULL ou maior que agora
          query = query
            .not('sale_price', 'is', null)
            .order('discount_value', { ascending: false })
            .order('created_at', { ascending: false });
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
      let processedData = data.map((product: any) => ({
        ...product,
        images: product.images?.sort((a: any, b: any) => {
          // Ordenar por is_primary primeiro, depois por order
          if (a.is_primary && !b.is_primary) return -1;
          if (!a.is_primary && b.is_primary) return 1;
          return (a.order || 0) - (b.order || 0);
        }) || [],
      })) as HomepageProduct[];

      // Filtro adicional para promoções: sale_price deve ser menor que price
      // E discount_valid_until deve ser NULL ou maior que agora
      if (section === 'promotions') {
        const now = new Date();
        processedData = processedData.filter((product: any) => {
          // Verificar se tem sale_price e é menor que price
          const hasValidDiscount = product.sale_price !== null && 
                                   product.sale_price < product.price;
          
          if (!hasValidDiscount) return false;

          // Verificar se desconto ainda é válido (se tiver data de expiração)
          if (product.discount_valid_until) {
            const validUntil = new Date(product.discount_valid_until);
            return validUntil > now;
          }

          // Se não tiver data de expiração, está válido
          return true;
        });

        // Ordenar por maior desconto primeiro
        processedData.sort((a: any, b: any) => {
          const discountA = a.discount_value || ((a.price - a.sale_price) / a.price * 100);
          const discountB = b.discount_value || ((b.price - b.sale_price) / b.price * 100);
          return discountB - discountA;
        });
      }

      // ✅ CORREÇÃO: Ordenar imagens por is_primary DESC, order ASC para cada produto
      processedData.forEach((product: any) => {
        if (product.images && Array.isArray(product.images)) {
          product.images.sort((a: any, b: any) => {
            // Primeiro: is_primary (true vem antes de false)
            if (a.is_primary && !b.is_primary) return -1;
            if (!a.is_primary && b.is_primary) return 1;
            // Segundo: order (menor vem antes)
            return (a.order || 0) - (b.order || 0);
          });
        }
      });

      // Resolver color_data (IDs) para color_swatches (nome + hex)
      const swatches = await resolveProductsColorSwatches(processedData);
      processedData.forEach((product: any, i: number) => {
        product.color_swatches = swatches[i]?.length ? swatches[i] : undefined;
      });

      return processedData;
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

