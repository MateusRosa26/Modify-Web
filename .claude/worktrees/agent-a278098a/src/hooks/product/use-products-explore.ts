import { useQuery } from '@tanstack/react-query';
import { supabase } from '@lib/supabase';
import { resolveProductsColorSwatches } from '@lib/colors';
import type { ProductFiltersData } from '@components/product';
import { PRICE_RANGE_CONFIG } from '@components/product/ProductFilters.constants';

export interface ExploreProduct {
  id: string;
  short_id?: string | null;
  name: string;
  price: number;
  sale_price?: number | null;
  slug?: string;
  discount_value?: number | null;
  color_data?: string[] | { colors?: string[] } | null;
  /** Cores resolvidas (nome + hex) para exibição no card. */
  color_swatches?: Array<{ name: string; hexCode: string }>;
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
  categories?: { slug: string | null; gender: string | null } | null;
  subcategories?: { slug: string | null } | null;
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
          short_id,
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
            slug,
            brand_name,
            profile_image
          ),
          categories:category_id(
            slug,
            gender
          ),
          subcategories:product_subcategories!subcategory_id(
            slug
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

      // Aplicar filtros baseados em sortOrder
      // Se for "newest", filtrar produtos dos últimos 30 dias
      if (filters.sortOrder === 'newest') {
        const thirtyDaysAgo = new Date();
        thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);
        countQuery = countQuery.gte('created_at', thirtyDaysAgo.toISOString());
        productsQuery = productsQuery.gte('created_at', thirtyDaysAgo.toISOString());
      }

      // Aplicar outros filtros (Unissex aparece em Fem e Masc)
      if (filters.gender) {
        if (filters.gender === 'FEMININO') {
          countQuery = countQuery.or('gender.eq.FEMININO,gender.eq.UNISEX');
          productsQuery = productsQuery.or('gender.eq.FEMININO,gender.eq.UNISEX');
        } else if (filters.gender === 'MASCULINO') {
          countQuery = countQuery.or('gender.eq.MASCULINO,gender.eq.UNISEX');
          productsQuery = productsQuery.or('gender.eq.MASCULINO,gender.eq.UNISEX');
        } else {
          countQuery = countQuery.eq('gender', 'UNISEX');
          productsQuery = productsQuery.eq('gender', 'UNISEX');
        }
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
      
      // Definir ordenação baseada em sortOrder
      let finalQuery = productsQuery;
      
      // Usar sortOrder ou padrão 'trending'
      const sortOrder = filters.sortOrder || 'trending';
      
      if (sortOrder) {
        // Aplicar ordenação personalizada
        switch (sortOrder) {
          case 'price_asc':
            // Preço: Menor para o maior
            // Ordenar por price primeiro (a ordenação final será feita no código considerando sale_price)
            finalQuery = finalQuery.order('price', { ascending: true, nullsFirst: false });
            break;
          
          case 'price_desc':
            // Preço: Maior para o menor
            // Ordenar por price primeiro (a ordenação final será feita no código considerando sale_price)
            finalQuery = finalQuery.order('price', { ascending: false, nullsFirst: false });
            break;
          
          case 'newest':
            // Novidades - ordenar por data de criação (mais recentes primeiro)
            finalQuery = finalQuery.order('created_at', { ascending: false, nullsFirst: false });
            break;
          
          case 'rating_desc':
            // Mais bem avaliados - ordenar por rating (se existir) ou favorites_count
            // Como não temos campo rating direto, usar favorites_count como proxy
            finalQuery = finalQuery
              .order('total_favorites_count', { ascending: false, nullsFirst: false })
              .order('favorites_count', { ascending: false, nullsFirst: false });
            break;
          
          case 'sales_desc':
            // Mais vendidos - ordenar por sales_count, desempate por views_count
            finalQuery = finalQuery
              .order('sales_count', { ascending: false, nullsFirst: false })
              .order('views_count', { ascending: false, nullsFirst: false });
            break;
          
          case 'discount_desc':
            // Maiores descontos - ordenar por discount_value, depois por diferença entre price e sale_price
            finalQuery = finalQuery
              .order('discount_value', { ascending: false, nullsFirst: true })
              .order('price', { ascending: false, nullsFirst: false });
            break;
          
          case 'trending':
            // Recomendados - ordenar por views_count primeiro, depois sales_count
            finalQuery = finalQuery
              .order('views_count', { ascending: false, nullsFirst: false })
              .order('sales_count', { ascending: false, nullsFirst: false });
            break;
          
          default:
            // Fallback: ordenar por created_at
            finalQuery = finalQuery.order('created_at', { ascending: false, nullsFirst: false });
        }
      } else {
        // Padrão: ordenar por trending (views_count e sales_count)
        finalQuery = finalQuery
          .order('views_count', { ascending: false, nullsFirst: false })
          .order('sales_count', { ascending: false, nullsFirst: false });
      }
      
      const { data: products, error: productsError } = await finalQuery
        .range(offset, offset + limit - 1);

      if (productsError) {
        throw new Error(`Erro ao buscar produtos: ${productsError.message}`);
      }

      // Filtrar por tamanho e cor (filtros em arrays JSON)
      let filteredProducts = products || [];

      // Aplicar ordenação adicional no código se necessário (para preço final e descontos)
      // Isso é necessário porque o banco não calcula o preço final automaticamente
      const currentSortOrder = filters.sortOrder || 'trending';
      
      if (currentSortOrder === 'price_asc' || currentSortOrder === 'price_desc') {
        filteredProducts = filteredProducts.sort((a: any, b: any) => {
          // Calcular preço final de cada produto (sale_price se existir e for menor, senão price)
          const hasValidSalePriceA = a.sale_price !== null && 
                                     a.sale_price !== undefined && 
                                     !isNaN(a.sale_price) &&
                                     a.sale_price < a.price;
          const hasValidSalePriceB = b.sale_price !== null && 
                                     b.sale_price !== undefined && 
                                     !isNaN(b.sale_price) &&
                                     b.sale_price < b.price;
          
          const priceA = hasValidSalePriceA ? a.sale_price : a.price;
          const priceB = hasValidSalePriceB ? b.sale_price : b.price;
          
          if (currentSortOrder === 'price_asc') {
            return priceA - priceB;
          } else {
            return priceB - priceA;
          }
        });
      } else if (currentSortOrder === 'discount_desc') {
        // Ordenar: primeiro produtos com desconto (maior desconto absoluto), depois produtos sem desconto (menor preço final)
        filteredProducts = filteredProducts.sort((a: any, b: any) => {
          // Verificar se produto tem desconto válido
          const hasValidSalePriceA = a.sale_price !== null && 
                                     a.sale_price !== undefined && 
                                     !isNaN(a.sale_price) &&
                                     a.sale_price < a.price;
          const hasValidSalePriceB = b.sale_price !== null && 
                                     b.sale_price !== undefined && 
                                     !isNaN(b.sale_price) &&
                                     b.sale_price < b.price;
          
          const hasDiscountA = hasValidSalePriceA || (a.discount_value && a.discount_value > 0);
          const hasDiscountB = hasValidSalePriceB || (b.discount_value && b.discount_value > 0);
          
          // Calcular desconto absoluto
          const discountA = hasValidSalePriceA 
            ? a.price - a.sale_price
            : (a.discount_value || 0);
          const discountB = hasValidSalePriceB 
            ? b.price - b.sale_price
            : (b.discount_value || 0);
          
          // Calcular preço final
          const finalPriceA = hasValidSalePriceA ? a.sale_price : a.price;
          const finalPriceB = hasValidSalePriceB ? b.sale_price : b.price;
          
          // Se ambos têm desconto: ordenar por maior desconto absoluto
          if (hasDiscountA && hasDiscountB) {
            return discountB - discountA;
          }
          
          // Se apenas A tem desconto: A vem primeiro
          if (hasDiscountA && !hasDiscountB) {
            return -1;
          }
          
          // Se apenas B tem desconto: B vem primeiro
          if (!hasDiscountA && hasDiscountB) {
            return 1;
          }
          
          // Se nenhum tem desconto: ordenar por menor preço final
          return finalPriceA - finalPriceB;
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

      // Resolver color_data (IDs) para color_swatches (nome + hex) para exibir as cores no card
      const withSellerId = processedProducts.map((p: any) => ({
        ...p,
        seller_id: p.seller_id ?? '',
      }));
      const swatches = await resolveProductsColorSwatches(withSellerId);
      const productsWithSwatches = processedProducts.map((p: any, i: number) => ({
        ...p,
        color_swatches: swatches[i]?.length ? swatches[i] : undefined,
      }));

      // Se houver filtros de tamanho/cor/qualidade/materiais/faixas de preço, recalcular o count
      let finalCount = count || 0;
      if (filters.sizes || filters.colors || filters.qualityLevels || filters.fabricIds || filters.priceRanges) {
        // Buscar todos os produtos com os filtros aplicados (sem paginação) para contar
        // Incluir campos necessários para filtros de qualidade, materiais e faixas de preço
        const needsQualityFields = filters.qualityLevels || filters.fabricIds;
        const needsPriceFields = filters.priceRanges;
        const needsDiscountFields = filters.sortOrder === 'discount_desc';
        const selectFields = needsQualityFields
          ? needsPriceFields || needsDiscountFields
            ? 'id, size_data, color_data, price, sale_price, discount_value, quality:product_quality(id, quality_level_id, fabric_id)'
            : 'id, size_data, color_data, quality:product_quality(id, quality_level_id, fabric_id)'
          : needsPriceFields || needsDiscountFields
            ? 'id, size_data, color_data, price, sale_price, discount_value'
            : 'id, size_data, color_data';
        
        let countQueryWithFilters = supabase
          .from('products')
          .select(selectFields, { count: 'exact', head: false })
          .eq('status', 'ACTIVE')
          .eq('is_in_stock', true);

        // Aplicar os mesmos filtros da query principal
        // Se for "newest", filtrar produtos dos últimos 30 dias
        if (filters.sortOrder === 'newest') {
          const thirtyDaysAgo = new Date();
          thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);
          countQueryWithFilters = countQueryWithFilters.gte('created_at', thirtyDaysAgo.toISOString());
        }
        
        if (filters.gender) {
          if (filters.gender === 'FEMININO') {
            countQueryWithFilters = countQueryWithFilters.or('gender.eq.FEMININO,gender.eq.UNISEX');
          } else if (filters.gender === 'MASCULINO') {
            countQueryWithFilters = countQueryWithFilters.or('gender.eq.MASCULINO,gender.eq.UNISEX');
          } else {
            countQueryWithFilters = countQueryWithFilters.eq('gender', 'UNISEX');
          }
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
        products: productsWithSwatches as ExploreProduct[],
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

