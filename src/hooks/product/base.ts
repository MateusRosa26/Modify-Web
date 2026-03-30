import { useMemo } from 'react';
import { useQuery } from '@tanstack/react-query';
import { supabase } from '@lib/supabase';

// ============================================================================
// INTERFACES UNIFICADAS
// ============================================================================

export interface ProductBase {
  id: string;
  name: string;
  description: string;
  price: number;
  sale_price?: number | null;
  status: string;
  is_featured?: boolean | null;
  stock_quantity?: number | null;
  track_inventory?: boolean | null;
  gender?: string | null;
  created_at: string;
  updated_at: string;
  published_at?: string | null;
  sales_count?: number | null;
  favorites_count?: number | null;
  total_favorites_count?: number | null;
  views_count?: number | null;
  category_id?: string | null;
  seller_id?: string | null;
  subcategory_id?: string | null;
  size_chart_id?: string | null;
  subcategory_size_chart_id?: string | null;
  exclusivity_id?: string | null;
  sku?: string | null;
  slug?: string | null;
  total_stock?: number | null;
  is_in_stock?: boolean | null;
  exclusivity_type?: string | null;
  cuidados_conservacao?: string | null;
  tipo_estampa?: string | null;
  size_data?: any;
  color_data?: any;
  color_images?: any;
  color_variants?: any;
  inventory_data?: any;
  exclusivity_data?: any;
  exclusivity_metadata?: any;
  
  // Sob demanda
  is_on_demand?: boolean | null;
  production_days?: number | null;

  // Campos de desconto
  discount_type?: string | null;
  discount_value?: number | null;
  discount_valid_until?: string | null;
  discount_created_at?: string | null;
  
  // Relacionamentos opcionais (baseados no include)
  category?: {
    id: string;
    name: string;
    slug?: string;
    gender?: string;
  } | null;
  categories?: {
    id: string;
    name: string;
    slug?: string;
    gender?: string;
  } | null;
  subcategories?: {
    id: string;
    name: string;
    slug?: string;
  } | null;
  seller?: {
    id: string;
    brand_name?: string | null;
    profile_image?: string | null;
    bio?: string | null;
    average_rating?: number | null;
    total_orders?: number | null;
  } | null;
  size_table?: {
    id: string;
    name: string;
    sizes?: any;
  } | null;
  images?: {
    id: string;
    image: string;
    alt_text?: string | null;
    is_primary: boolean;
    image_type?: string;
    order?: number;
  }[];
  inventory?: {
    id: string;
    size_name?: string | null;
    color_name?: string | null;
    quantity: number;
    available_quantity?: number | null;
    is_active?: boolean | null;
    standard_colors?: {
      name: string;
      hex_code: string;
    } | null;
  }[];
  exclusivity?: {
    id: string;
    exclusivity_type: string;
    display_tag: string;
    is_highlighted?: boolean | null;
    allow_restock?: boolean | null;
    max_quantity?: number | null;
    delivery_days?: number | null;
  } | null;
  quality?: {
    id: string;
    finishing_points?: number | null;
    performance_points?: number | null;
    construction_points?: number | null;
    grammage_points?: number | null;
    grammage_weight?: number | null;
    grammage_unit?: string | null;
    total_points?: number | null;
    is_verified?: boolean | null;
    quality_levels?: {
      id: string;
      name: string;
      description?: string | null;
      display_name?: string | null;
    } | null;
    fabric_matrix?: {
      id: string;
      name: string;
      description?: string | null;
      fabric_type?: string | null;
      display_name?: string | null;
    } | null;
    finishing?: {
      id: string;
      params: {
        id: string;
        name: string;
        display_name: string;
        description: string;
      };
    }[];
    performance?: {
      id: string;
      params: {
        id: string;
        name: string;
        display_name: string;
        description: string;
      };
    }[];
    construction?: {
      id: string;
      params: {
        id: string;
        name: string;
        display_name: string;
        description: string;
      };
    }[];
  } | null;
  
  // Campos calculados
  rating?: number;
  trending_score?: number;
  recommendation_score?: number;
}

export interface ProductsOptions {
  // Filtros
  filter?: {
    sellerId?: string;
    categoryId?: string;
    subcategoryId?: string;
    gender?: string;
    status?: string;
    isPublic?: boolean;
    isNew?: boolean;
    trending?: boolean;
    recommended?: boolean;
    isFeatured?: boolean;
    priceMin?: number;
    priceMax?: number;
    stockMin?: number;
  };
  
  // Paginação
  pagination?: {
    page?: number;
    limit?: number;
    offset?: number;
  };
  
  // Ordenação
  orderBy?: {
    field: string;
    direction: 'asc' | 'desc';
  };
  
  // Campos a incluir
  include?: {
    category?: boolean;
    seller?: boolean;
    sizeTable?: boolean;
    images?: boolean;
    inventory?: boolean;
    exclusivity?: boolean;
    quality?: boolean;
    reviews?: boolean;
  };
  
  // Cache
  cache?: {
    enabled?: boolean;
    duration?: number; // em ms
    key?: string;
  };
  
  // Callbacks
  onLoadingChange?: (loading: boolean) => void;
  onError?: (error: Error) => void;
}

export interface ProductsResult {
  products: ProductBase[];
  isLoading: boolean;
  error: Error | null;
  refetch: () => void;
  hasMore?: boolean;
  fetchMore?: () => void;
  isFetchingMore?: boolean;
}

// ============================================================================
// HOOK BASE UNIFICADO
// ============================================================================

// Cache management functions
export const clearProductsCache = () => {
  // Placeholder for cache clearing
  console.log('Cache cleared');
};

export const getCacheStats = () => {
  // Placeholder for cache stats
  return { size: 0, hits: 0, misses: 0 };
};

export function useProductsBase(options: ProductsOptions = {}): ProductsResult {
  // Configurações padrão
  const config = useMemo(() => ({
    filter: {
      status: 'ACTIVE',
      ...options.filter
    },
    pagination: {
      page: 1,
      limit: 20,
      ...options.pagination
    },
    orderBy: {
      field: 'created_at',
      direction: 'desc' as const,
      ...options.orderBy
    },
    include: {
      category: true,
      seller: true,
      sizeTable: true,
      images: true,
      ...options.include
    },
    cache: {
      enabled: true,
      ...options.cache
    }
  }), [options]);

  // Usar React Query em vez de useState
  const { data: products = [], isLoading, error, refetch } = useQuery<ProductBase[]>({
    queryKey: ['products', config],
    queryFn: async (): Promise<ProductBase[]> => {
      // Função para construir query Supabase
      const buildQuery = () => {
        let selectFields = `
          id,
          name,
          description,
          price,
          sale_price,
          status,
          is_featured,
          stock_quantity,
          track_inventory,
          total_stock,
          is_in_stock,
          gender,
          cuidados_conservacao,
          tipo_estampa,
          size_data,
          color_data,
          color_images,
          color_variants,
          created_at,
          updated_at,
          seller_id,
          category_id,
          discount_type,
          discount_value,
          discount_valid_until,
          discount_created_at,
          sales_count,
          views_count,
          favorites_count,
          total_favorites_count`;

        if (config.include.category) {
          selectFields += `,
            categories:category_id(
              id,
              name,
              slug
            )`;
        }

        if (config.include.seller) {
          selectFields += `,
            seller:seller_id(
              id,
              slug,
              brand_name,
              is_verified
            )`;
        }

        if (config.include.images) {
          selectFields += `,
            images:product_images(
              id,
              image,
              alt_text,
              is_primary,
              order
            )`;
        }

        if (config.include.quality) {
          selectFields += `,
            quality:product_quality(
              id,
              finishing_points,
              performance_points,
              construction_points,
              grammage_points,
              total_points,
              is_verified,
              quality_levels:quality_level_id(
                id,
                name,
                description,
                display_name
              ),
              fabric_matrix:fabric_id(
                id,
                name,
                description,
                fabric_type,
                display_name
              )
            )`;
        }

        let query = supabase.from('products').select(selectFields);

        // Aplicar filtros
        if (config.filter.sellerId) {
          query = query.eq('seller_id', config.filter.sellerId);
        }
        if (config.filter.categoryId) {
          query = query.eq('category_id', config.filter.categoryId);
        }
        if (config.filter.status) {
          query = query.eq('status', config.filter.status);
        }
        if (config.filter.isFeatured !== undefined) {
          query = query.eq('is_featured', config.filter.isFeatured);
        }
      if (config.filter.gender) {
        if (config.filter.gender === 'FEMININO') {
          query = query.or('gender.eq.FEMININO,gender.eq.UNISEX');
        } else if (config.filter.gender === 'MASCULINO') {
          query = query.or('gender.eq.MASCULINO,gender.eq.UNISEX');
        } else {
          query = query.eq('gender', 'UNISEX');
        }
      }

        // Aplicar ordenação
        if (config.orderBy.field) {
          query = query.order(config.orderBy.field, { 
            ascending: config.orderBy.direction === 'asc' 
          });
        }

        // Aplicar paginação
        const offset = (config.pagination.page - 1) * config.pagination.limit;
        query = query.range(offset, offset + config.pagination.limit - 1);

        return query;
      };

      const { data, error } = await buildQuery();

      if (error) throw error;
      
      // Ensure data is an array of ProductBase objects
      if (!data || !Array.isArray(data)) {
        return [];
      }
      
      // Filter out any error objects and ensure we have valid ProductBase objects
      const validProducts = data.filter((item) => {
        return item && typeof item === 'object' && 'id' in item && 'name' in item && !('error' in item);
      }) as ProductBase[];
      
      // ✅ CORREÇÃO: Ordenar imagens por is_primary DESC, order ASC para cada produto
      validProducts.forEach((product: any) => {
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
      
      return validProducts;
    },
    enabled: config.cache?.enabled,
  });

  return {
    products,
    isLoading,
    error,
    refetch,
  };
}
