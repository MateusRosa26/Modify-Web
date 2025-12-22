import { useQuery } from '@tanstack/react-query';
import { supabase } from '@lib/supabase';
import type { ProductFiltersData } from '@components/product';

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
  filters?: ProductFiltersData;
}

export function useProductsExplore(options: UseProductsExploreOptions = {}) {
  const { page = 1, limit = 24, filters = {} } = options;

  const { data, isLoading, error } = useQuery({
    queryKey: ['explore-products', page, limit, filters],
    queryFn: async (): Promise<{ products: ExploreProduct[]; totalCount: number }> => {
      // Construir query base
      let countQuery = supabase
        .from('products')
        .select('*', { count: 'exact', head: true })
        .eq('status', 'ACTIVE')
        .eq('is_in_stock', true);

      let productsQuery = supabase
        .from('products')
        .select(`
          id,
          name,
          price,
          sale_price,
          slug,
          discount_value,
          gender,
          category_id,
          subcategory_id,
          seller_id,
          size_data,
          color_data,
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
        .eq('is_in_stock', true);

      // Aplicar filtros
      if (filters.gender) {
        countQuery = countQuery.eq('gender', filters.gender);
        productsQuery = productsQuery.eq('gender', filters.gender);
      }

      if (filters.brandIds && filters.brandIds.length > 0) {
        countQuery = countQuery.in('seller_id', filters.brandIds);
        productsQuery = productsQuery.in('seller_id', filters.brandIds);
      }

      if (filters.minPrice !== undefined) {
        countQuery = countQuery.gte('price', filters.minPrice);
        productsQuery = productsQuery.gte('price', filters.minPrice);
      }

      if (filters.maxPrice !== undefined) {
        countQuery = countQuery.lte('price', filters.maxPrice);
        productsQuery = productsQuery.lte('price', filters.maxPrice);
      }

      if (filters.categoryIds && filters.categoryIds.length > 0) {
        countQuery = countQuery.in('category_id', filters.categoryIds);
        productsQuery = productsQuery.in('category_id', filters.categoryIds);
      }

      if (filters.subcategoryIds && filters.subcategoryIds.length > 0) {
        countQuery = countQuery.in('subcategory_id', filters.subcategoryIds);
        productsQuery = productsQuery.in('subcategory_id', filters.subcategoryIds);
      }

      // Buscar total de produtos
      const { count } = await countQuery;

      // Buscar produtos com paginação
      const offset = (page - 1) * limit;
      const { data: products, error: productsError } = await productsQuery
        .order('created_at', { ascending: false })
        .range(offset, offset + limit - 1);

      if (productsError) {
        throw new Error(`Erro ao buscar produtos: ${productsError.message}`);
      }

      // Filtrar por tamanho e cor (filtros em arrays JSON)
      let filteredProducts = products || [];

      if (filters.sizes && filters.sizes.length > 0) {
        filteredProducts = filteredProducts.filter((product: any) => {
          if (!product.size_data || !Array.isArray(product.size_data)) return false;
          return filters.sizes!.some(size => product.size_data.includes(size));
        });
      }

      if (filters.colors && filters.colors.length > 0) {
        // Buscar nomes das cores filtradas para suportar formato objeto
        const { data: filteredColorNames } = await supabase
          .from('standard_colors')
          .select('id, name')
          .eq('is_active', true)
          .in('id', filters.colors);
        
        const { data: filteredCustomColorNames } = await supabase
          .from('seller_custom_colors')
          .select('id, name')
          .eq('is_active', true)
          .in('id', filters.colors);

        const colorNamesMap = new Map<string, string>();
        (filteredColorNames || []).forEach((c: any) => colorNamesMap.set(c.id, c.name.toLowerCase()));
        (filteredCustomColorNames || []).forEach((c: any) => colorNamesMap.set(c.id, c.name.toLowerCase()));

        filteredProducts = filteredProducts.filter((product: any) => {
          if (!product.color_data) return false;
          
          // Formato 1: Array de IDs
          if (Array.isArray(product.color_data)) {
            return filters.colors!.some(colorId => product.color_data.includes(colorId));
          }
          
          // Formato 2: Objeto com propriedade colors contendo nomes
          if (typeof product.color_data === 'object' && product.color_data.colors) {
            const productColorNames = Array.isArray(product.color_data.colors) 
              ? product.color_data.colors.map((c: string) => c.toLowerCase())
              : [];
            
            // Verificar se algum ID do filtro corresponde a algum nome do produto
            return filters.colors!.some(colorId => {
              const colorName = colorNamesMap.get(colorId);
              return colorName && productColorNames.includes(colorName);
            });
          }
          
          return false;
        });
      }

      // Processar e ordenar imagens
      const processedProducts = filteredProducts.map((product: any) => ({
        ...product,
        images: product.images?.sort((a: any, b: any) => {
          if (a.is_primary && !b.is_primary) return -1;
          if (!a.is_primary && b.is_primary) return 1;
          return (a.order || 0) - (b.order || 0);
        }) || [],
      }));

      // Se houver filtros de tamanho/cor, recalcular o count
      let finalCount = count || 0;
      if (filters.sizes || filters.colors) {
        // Buscar todos os produtos com os filtros aplicados (sem paginação) para contar
        let countQueryWithFilters = supabase
          .from('products')
          .select('id, size_data, color_data', { count: 'exact', head: false })
          .eq('status', 'ACTIVE')
          .eq('is_in_stock', true);

        // Aplicar os mesmos filtros da query principal
        if (filters.gender) {
          countQueryWithFilters = countQueryWithFilters.eq('gender', filters.gender);
        }
        if (filters.brandIds && filters.brandIds.length > 0) {
          countQueryWithFilters = countQueryWithFilters.in('seller_id', filters.brandIds);
        }
        if (filters.minPrice !== undefined) {
          countQueryWithFilters = countQueryWithFilters.gte('price', filters.minPrice);
        }
        if (filters.maxPrice !== undefined) {
          countQueryWithFilters = countQueryWithFilters.lte('price', filters.maxPrice);
        }
        if (filters.categoryIds && filters.categoryIds.length > 0) {
          countQueryWithFilters = countQueryWithFilters.in('category_id', filters.categoryIds);
        }
        if (filters.subcategoryIds && filters.subcategoryIds.length > 0) {
          countQueryWithFilters = countQueryWithFilters.in('subcategory_id', filters.subcategoryIds);
        }

        const { data: allProducts } = await countQueryWithFilters;
        
        if (allProducts) {
          let countFiltered = allProducts;
          
          if (filters.sizes && filters.sizes.length > 0) {
            countFiltered = countFiltered.filter((product: any) => {
              if (!product.size_data || !Array.isArray(product.size_data)) return false;
              return filters.sizes!.some(size => product.size_data.includes(size));
            });
          }

          if (filters.colors && filters.colors.length > 0) {
            // Buscar nomes das cores filtradas
            const { data: countFilteredColorNames } = await supabase
              .from('standard_colors')
              .select('id, name')
              .eq('is_active', true)
              .in('id', filters.colors);
            
            const { data: countFilteredCustomColorNames } = await supabase
              .from('seller_custom_colors')
              .select('id, name')
              .eq('is_active', true)
              .in('id', filters.colors);

            const countColorNamesMap = new Map<string, string>();
            (countFilteredColorNames || []).forEach((c: any) => countColorNamesMap.set(c.id, c.name.toLowerCase()));
            (countFilteredCustomColorNames || []).forEach((c: any) => countColorNamesMap.set(c.id, c.name.toLowerCase()));

            countFiltered = countFiltered.filter((product: any) => {
              if (!product.color_data) return false;
              
              // Formato 1: Array de IDs
              if (Array.isArray(product.color_data)) {
                return filters.colors!.some(colorId => product.color_data.includes(colorId));
              }
              
              // Formato 2: Objeto com propriedade colors contendo nomes
              if (typeof product.color_data === 'object' && product.color_data.colors) {
                const productColorNames = Array.isArray(product.color_data.colors) 
                  ? product.color_data.colors.map((c: string) => c.toLowerCase())
                  : [];
                
                return filters.colors!.some(colorId => {
                  const colorName = countColorNamesMap.get(colorId);
                  return colorName && productColorNames.includes(colorName);
                });
              }
              
              return false;
            });
          }

          finalCount = countFiltered.length;
        }
      }

      return {
        products: processedProducts as ExploreProduct[],
        totalCount: finalCount,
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

