import { useQuery } from '@tanstack/react-query';
import { supabase } from '@lib/supabase';
import type { ProductFiltersData } from '@components/product';
import { PRICE_RANGE_CONFIG } from '@components/product/ProductFilters.constants';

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
          views_count,
          sales_count,
          created_at,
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
          quality:product_quality(
            id,
            quality_level_id,
            fabric_id,
            quality_levels:quality_level_id(
              id,
              name,
              display_name
            ),
            fabric_matrix:fabric_id(
              id,
              name,
              display_name
            )
          )
        `)
        .eq('status', 'ACTIVE')
        .eq('is_in_stock', true);

      // Aplicar filtros de seção primeiro (trending, new, promotions)
      if (filters.section === 'trending') {
        // Produtos em alta: ordenar por views_count e sales_count
        // Não filtrar por trending_score pois pode não existir no banco
        // Apenas ordenar por popularidade (views_count, sales_count)
      } else if (filters.section === 'new') {
        // Novidades: produtos criados nos últimos 30 dias, ordenados por data de criação
        const thirtyDaysAgo = new Date();
        thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);
        countQuery = countQuery.gte('created_at', thirtyDaysAgo.toISOString());
        productsQuery = productsQuery.gte('created_at', thirtyDaysAgo.toISOString());
      } else if (filters.section === 'promotions') {
        // Promoções: produtos com desconto
        // Buscar produtos que têm sale_price não nulo OU discount_value > 0
        // Filtrar no código os que realmente têm desconto (sale_price < price)
        countQuery = countQuery.or('sale_price.not.is.null,discount_value.gt.0');
        productsQuery = productsQuery.or('sale_price.not.is.null,discount_value.gt.0');
      }

      // Aplicar outros filtros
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
      
      // Definir ordenação baseada na seção
      let orderBy = 'created_at';
      let orderAscending = false;
      
      if (filters.section === 'trending') {
        // Ordenar por views_count primeiro, depois sales_count
        // Usar múltiplas ordenações
        orderBy = 'views_count';
        orderAscending = false;
      } else if (filters.section === 'new') {
        // Ordenar por data de criação (mais recentes primeiro)
        orderBy = 'created_at';
        orderAscending = false;
      } else if (filters.section === 'promotions') {
        // Ordenar por maior desconto primeiro (discount_value)
        orderBy = 'discount_value';
        orderAscending = false;
      }
      
      // Para trending, aplicar múltiplas ordenações
      let finalQuery = productsQuery;
      if (filters.section === 'trending') {
        // Ordenar por views_count primeiro, depois sales_count
        finalQuery = finalQuery
          .order('views_count', { ascending: false, nullsFirst: false })
          .order('sales_count', { ascending: false, nullsFirst: false });
      } else {
        finalQuery = finalQuery.order(orderBy, { ascending: orderAscending, nullsFirst: false });
      }
      
      const { data: products, error: productsError } = await finalQuery
        .range(offset, offset + limit - 1);

      if (productsError) {
        throw new Error(`Erro ao buscar produtos: ${productsError.message}`);
      }

      // Filtrar por tamanho e cor (filtros em arrays JSON)
      let filteredProducts = products || [];

      // Filtrar promoções: apenas produtos que realmente têm desconto
      if (filters.section === 'promotions') {
        filteredProducts = filteredProducts.filter((product: any) => {
          // Produto tem desconto se:
          // 1. sale_price não é null E sale_price < price
          // 2. OU discount_value > 0
          const hasSalePrice = product.sale_price !== null && product.sale_price < product.price;
          const hasDiscount = product.discount_value && product.discount_value > 0;
          return hasSalePrice || hasDiscount;
        });
      }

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

      // Filtrar por qualidade (qualityLevels)
      if (filters.qualityLevels && filters.qualityLevels.length > 0) {
        filteredProducts = filteredProducts.filter((product: any) => {
          // Verificar se o produto tem dados de qualidade
          // quality pode ser null, array vazio, ou array com objetos
          if (!product.quality) {
            return false;
          }
          
          // Se for array, verificar se tem elementos
          const qualityArray = Array.isArray(product.quality) ? product.quality : [product.quality];
          if (qualityArray.length === 0) {
            return false;
          }
          
          // Verificar se algum nível de qualidade do produto está no filtro
          return qualityArray.some((q: any) => 
            q && q.quality_level_id && filters.qualityLevels!.includes(q.quality_level_id)
          );
        });
      }

      // Filtrar por materiais (fabricIds)
      if (filters.fabricIds && filters.fabricIds.length > 0) {
        filteredProducts = filteredProducts.filter((product: any) => {
          // Verificar se o produto tem dados de qualidade
          // quality pode ser null, array vazio, ou array com objetos
          if (!product.quality) {
            return false;
          }
          
          // Se for array, verificar se tem elementos
          const qualityArray = Array.isArray(product.quality) ? product.quality : [product.quality];
          if (qualityArray.length === 0) {
            return false;
          }
          
          // Verificar se algum material do produto está no filtro
          return qualityArray.some((q: any) => 
            q && q.fabric_id && filters.fabricIds!.includes(q.fabric_id)
          );
        });
      }

      // Filtrar por faixas de preço (priceRanges)
      if (filters.priceRanges && filters.priceRanges.length > 0) {
        filteredProducts = filteredProducts.filter((product: any) => {
          // Calcular preço final: usar sale_price se existir, for válido e for menor que price, senão usar price
          const hasValidSalePrice = product.sale_price !== null && 
                                    product.sale_price !== undefined && 
                                    !isNaN(product.sale_price) &&
                                    product.sale_price < product.price;
          
          const finalPrice = hasValidSalePrice ? product.sale_price : product.price;
          
          // Verificar se o preço final está em alguma das faixas selecionadas
          return filters.priceRanges!.some((rangeId) => {
            const range = PRICE_RANGE_CONFIG.find(r => r.id === rangeId);
            if (!range) return false;
            
            // Verificar se o preço está dentro da faixa
            if (range.max === Infinity) {
              return finalPrice >= range.min;
            }
            return finalPrice >= range.min && finalPrice <= range.max;
          });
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

      // Se houver filtros de tamanho/cor/qualidade/materiais/faixas de preço ou seção de promoções, recalcular o count
      let finalCount = count || 0;
      if (filters.sizes || filters.colors || filters.qualityLevels || filters.fabricIds || filters.priceRanges || filters.section === 'promotions') {
        // Buscar todos os produtos com os filtros aplicados (sem paginação) para contar
        // Incluir campos necessários para filtros de promoções, qualidade, materiais e faixas de preço
        const needsQualityFields = filters.qualityLevels || filters.fabricIds;
        const needsPriceFields = filters.priceRanges;
        const selectFields = filters.section === 'promotions' 
          ? needsQualityFields
            ? 'id, size_data, color_data, price, sale_price, discount_value, quality:product_quality(id, quality_level_id, fabric_id)'
            : needsPriceFields
              ? 'id, size_data, color_data, price, sale_price, discount_value'
              : 'id, size_data, color_data, price, sale_price, discount_value'
          : needsQualityFields
            ? needsPriceFields
              ? 'id, size_data, color_data, price, sale_price, quality:product_quality(id, quality_level_id, fabric_id)'
              : 'id, size_data, color_data, quality:product_quality(id, quality_level_id, fabric_id)'
            : needsPriceFields
              ? 'id, size_data, color_data, price, sale_price'
              : 'id, size_data, color_data';
        
        let countQueryWithFilters = supabase
          .from('products')
          .select(selectFields, { count: 'exact', head: false })
          .eq('status', 'ACTIVE')
          .eq('is_in_stock', true);

        // Aplicar os mesmos filtros da query principal
        if (filters.section === 'trending') {
          // Trending: não precisa filtrar, apenas ordenar
        } else if (filters.section === 'new') {
          const thirtyDaysAgo = new Date();
          thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);
          countQueryWithFilters = countQueryWithFilters.gte('created_at', thirtyDaysAgo.toISOString());
        } else if (filters.section === 'promotions') {
          // Promoções: produtos com desconto
          countQueryWithFilters = countQueryWithFilters.or('sale_price.not.is.null,discount_value.gt.0');
        }
        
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
          
          // Filtrar promoções: apenas produtos que realmente têm desconto
          if (filters.section === 'promotions') {
            countFiltered = countFiltered.filter((product: any) => {
              const hasSalePrice = product.sale_price !== null && product.sale_price < product.price;
              const hasDiscount = product.discount_value && product.discount_value > 0;
              return hasSalePrice || hasDiscount;
            });
          }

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

          // Filtrar por qualidade (qualityLevels)
          if (filters.qualityLevels && filters.qualityLevels.length > 0) {
            countFiltered = countFiltered.filter((product: any) => {
              // Verificar se o produto tem dados de qualidade
              if (!product.quality) {
                return false;
              }
              
              // Se for array, verificar se tem elementos
              const qualityArray = Array.isArray(product.quality) ? product.quality : [product.quality];
              if (qualityArray.length === 0) {
                return false;
              }
              
              return qualityArray.some((q: any) => 
                q && q.quality_level_id && filters.qualityLevels!.includes(q.quality_level_id)
              );
            });
          }

          // Filtrar por materiais (fabricIds)
          if (filters.fabricIds && filters.fabricIds.length > 0) {
            countFiltered = countFiltered.filter((product: any) => {
              // Verificar se o produto tem dados de qualidade
              if (!product.quality) {
                return false;
              }
              
              // Se for array, verificar se tem elementos
              const qualityArray = Array.isArray(product.quality) ? product.quality : [product.quality];
              if (qualityArray.length === 0) {
                return false;
              }
              
              return qualityArray.some((q: any) => 
                q && q.fabric_id && filters.fabricIds!.includes(q.fabric_id)
              );
            });
          }

          // Filtrar por faixas de preço (priceRanges)
          if (filters.priceRanges && filters.priceRanges.length > 0) {
            countFiltered = countFiltered.filter((product: any) => {
              // Calcular preço final: usar sale_price se existir, for válido e for menor que price, senão usar price
              const hasValidSalePrice = product.sale_price !== null && 
                                        product.sale_price !== undefined && 
                                        !isNaN(product.sale_price) &&
                                        product.sale_price < product.price;
              
              const finalPrice = hasValidSalePrice ? product.sale_price : product.price;
              
              // Verificar se o preço final está em alguma das faixas selecionadas
              return filters.priceRanges!.some((rangeId) => {
                const range = PRICE_RANGE_CONFIG.find(r => r.id === rangeId);
                if (!range) return false;
                
                // Verificar se o preço está dentro da faixa
                if (range.max === Infinity) {
                  return finalPrice >= range.min;
                }
                return finalPrice >= range.min && finalPrice <= range.max;
              });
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

