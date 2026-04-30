// =====================================================
// HOOK: useSellerProducts
// Gestão de produtos do vendedor com funcionalidades de desconto
// =====================================================

import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@lib/supabase';
import { useAuthSupabase } from '@hooks/auth/use-auth-supabase';
import type { ProductBase } from './base';

export interface SellerProduct extends ProductBase {
  // Campos específicos para gestão do vendedor
  hasDiscount: boolean;
  discountPercentage?: number;
  originalPrice: number;
  currentPrice: number;
  stockStatus: 'in_stock' | 'low_stock' | 'out_of_stock';
  salesThisMonth?: number;
  viewsThisMonth?: number;
  cartAdditionsThisMonth?: number; // Número de adições ao carrinho
  totalFavorites?: number; // Total de vezes que o produto foi favoritado
  qualityLevel?: string | null; // Nome do nível de qualidade (basico, qualidade, premium, alta_qualidade, luxo)
  exclusivityType?: string | null; // Tipo de exclusividade (unique_piece, on_demand, upcycling)
}

export interface ProductFilters {
  status?: 'ACTIVE' | 'INACTIVE' | 'DRAFT' | 'ARCHIVED' | 'SOLD_OUT';
  hasDiscount?: boolean;
  stockStatus?: 'in_stock' | 'low_stock' | 'out_of_stock';
  search?: string;
  categoryId?: string;
  categoryIds?: string[]; // Array de categorias
  subcategoryIds?: string[]; // Array de subcategorias
  genders?: string[]; // Array de gêneros
  sortBy?: 'name' | 'price' | 'created_at' | 'sales_count' | 'views_count';
  sortOrder?: 'asc' | 'desc';
}

export interface ProductStats {
  totalProducts: number;
  activeProducts: number;
  productsWithDiscount: number;
  totalSales: number;
  totalViews: number;
  totalFavorites: number;
  totalCartAdditions: number;
  averagePrice: number;
}

export function useSellerProducts(filters: ProductFilters = {}) {
  const queryClient = useQueryClient();
  const { user } = useAuthSupabase();


  // Buscar produtos do vendedor
  const {
    data: products = [],
    isLoading,
    error,
    refetch
  } = useQuery({
    queryKey: ['seller-products', user?.id, filters],
    queryFn: async (): Promise<SellerProduct[]> => {
      if (!user) {
        throw new Error('Usuário não autenticado');
      }

      // Buscar seller_profile para obter o ID correto
      const { data: sellerProfile, error: profileError } = await supabase
        .from('seller_profiles')
        .select('id')
        .eq('user_id', user.id)
        .single();

      const sellerId = profileError || !sellerProfile ? user.id : sellerProfile.id;

      // Construir query base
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
          stock_quantity,
          track_inventory,
          total_stock,
          is_in_stock,
          gender,
          created_at,
          updated_at,
          published_at,
          sales_count,
          favorites_count,
          total_favorites_count,
          views_count,
          category_id,
          subcategory_id,
          seller_id,
          discount_type,
          discount_value,
          discount_valid_until,
          discount_created_at,
          exclusivity_type,
          categories:category_id(
            id,
            name,
            slug
          ),
          images:product_images(
            id,
            image,
            alt_text,
            is_primary,
            order
          ),
          inventory:product_inventory(
            id,
            size_name,
            color_name,
            quantity,
            available_quantity,
            is_active,
            standard_color_id,
            seller_custom_color_id,
            standard_colors:standard_color_id(
              name,
              hex_code
            ),
            seller_custom_colors:seller_custom_color_id(
              name,
              hex_code
            )
          ),
          quality:product_quality(
            id,
            quality_level_id,
            quality_levels:quality_level_id(
              id,
              name,
              display_name
            )
          )
        `)
        .eq('seller_id', sellerId);

      // Aplicar filtros
      if (filters.status) {
        // Mapear INACTIVE (usado na UI) para DISCONTINUED (valor do enum no banco)
        const dbStatus = filters.status === 'INACTIVE' ? 'DISCONTINUED' : filters.status;
        query = query.eq('status', dbStatus);
      }

      // Filtro de categoria única (mantido para compatibilidade)
      if (filters.categoryId) {
        query = query.eq('category_id', filters.categoryId);
      }

      // Filtro de múltiplas categorias
      if (filters.categoryIds && filters.categoryIds.length > 0) {
        query = query.in('category_id', filters.categoryIds);
      }

      // Filtro de múltiplas subcategorias
      if (filters.subcategoryIds && filters.subcategoryIds.length > 0) {
        query = query.in('subcategory_id', filters.subcategoryIds);
      }

      // Filtro de múltiplos gêneros (Unissex aparece quando Fem ou Masc está selecionado)
      if (filters.genders && filters.genders.length > 0) {
        const hasFemOrMasc = filters.genders.some(g => g === 'FEMININO' || g === 'MASCULINO');
        const effectiveGenders = hasFemOrMasc ? [...new Set([...filters.genders, 'UNISEX'])] : filters.genders;
        query = query.in('gender', effectiveGenders);
      }

      if (filters.search) {
        query = query.ilike('name', `%${filters.search}%`);
      }

      // Aplicar ordenação
      const sortField = filters.sortBy || 'created_at';
      const sortOrder = filters.sortOrder || 'desc';
      query = query.order(sortField, { ascending: sortOrder === 'asc' });

      const { data, error: queryError } = await query;

      if (queryError) {
        throw queryError;
      }

      if (!data || !Array.isArray(data)) {
        return [];
      }

      // ===== BUSCAR MÉTRICAS DO PERÍODO (ÚLTIMOS 30 DIAS) =====
      // Usar analytics_product_metrics como fonte principal (dados agregados, não inflados)
      const productIds = data
        .map((p: any) => p?.id)
        .filter((id: any): id is string => id !== undefined && id !== null);
      
      const viewsThisMonth: Record<string, number> = {};
      const salesThisMonth: Record<string, number> = {};
      const cartAdditionsCount: Record<string, number> = {};
      
      if (productIds.length > 0) {
        try {
          // Calcular período (últimos 30 dias)
          const endDate = new Date();
          const startDate = new Date();
          startDate.setDate(startDate.getDate() - 30);
          const startDateStr = startDate.toISOString().split('T')[0];
          const endDateStr = endDate.toISOString().split('T')[0];

          // ===== BUSCAR VIEWS + SALES DE analytics_product_metrics (FONTE PRINCIPAL) =====
          const { data: productMetrics, error: metricsError } = await supabase
            .from('analytics_product_metrics')
            .select('product_id, views, sales, date')
            .eq('seller_id', user.id)
            .in('product_id', productIds)
            .gte('date', startDateStr)
            .lte('date', endDateStr);

          if (metricsError) {
            console.warn('⚠️ Erro ao buscar métricas do período (analytics_product_metrics):', metricsError);
          } else if (productMetrics) {
            productMetrics.forEach((metric: any) => {
              if (metric.product_id) {
                viewsThisMonth[metric.product_id] = (viewsThisMonth[metric.product_id] || 0) + (metric.views || 0);
                salesThisMonth[metric.product_id] = (salesThisMonth[metric.product_id] || 0) + (metric.sales || 0);
              }
            });

            if (__DEV__) {
              console.log('👁️ Views do período (analytics_product_metrics):', {
                totalMetrics: productMetrics.length,
                productsWithViews: Object.keys(viewsThisMonth).length,
                period: `${startDateStr} a ${endDateStr}`,
                sampleData: Object.entries(viewsThisMonth).slice(0, 3)
              });
            }
          }

          // ===== COMPLEMENTAR COM EVENTOS BRUTOS (SEMPRE BUSCAR) =====
          // Sempre buscar eventos brutos para garantir que eventos muito recentes sejam incluídos
          // e que não perdemos dados por qualquer motivo
          const { data: viewEvents, error: viewEventsError } = await supabase
            .from('analytics_events')
            .select('product_id')
            .eq('seller_id', user.id)
            .eq('event_type', 'product_view')
            .in('product_id', productIds)
            .gte('created_at', startDate.toISOString())
            .lte('created_at', endDate.toISOString());

          if (viewEventsError) {
            console.warn('⚠️ Erro ao buscar views do período (analytics_events):', viewEventsError);
          } else if (viewEvents) {
            // Contar views por produto dos eventos brutos
            const rawEventsCount: Record<string, number> = {};
            viewEvents.forEach((event: any) => {
              if (event.product_id) {
                rawEventsCount[event.product_id] = (rawEventsCount[event.product_id] || 0) + 1;
              }
            });

            // Combinar dados: usar analytics_product_metrics como base, mas usar eventos brutos se for maior
            // Isso garante que eventos muito recentes (não processados pelo trigger) sejam incluídos
            Object.keys(rawEventsCount).forEach(productId => {
              const aggregatedViews = viewsThisMonth[productId] || 0;
              const rawViews = rawEventsCount[productId];
              // Usar o maior valor entre agregado e eventos brutos (evita perder dados recentes)
              viewsThisMonth[productId] = Math.max(aggregatedViews, rawViews);
            });

            if (__DEV__) {
              console.log('👁️ Views combinadas (analytics_product_metrics + eventos brutos):', {
                totalRawEvents: viewEvents.length,
                productsWithRawEvents: Object.keys(rawEventsCount).length,
                sampleData: Object.entries(viewsThisMonth).slice(0, 3)
              });
            }
          }

          // ===== BUSCAR ADIÇÕES AO CARRINHO (analytics_product_metrics — mesmo período de 30 dias) =====
          const { data: cartMetrics, error: cartMetricsError } = await supabase
            .from('analytics_product_metrics')
            .select('product_id, cart_adds, date')
            .eq('seller_id', user.id)
            .in('product_id', productIds)
            .gte('date', startDateStr)
            .lte('date', endDateStr);

          if (cartMetricsError) {
            console.warn('⚠️ Erro ao buscar cart_adds do período (analytics_product_metrics):', cartMetricsError);
          } else if (cartMetrics) {
            cartMetrics.forEach((metric: any) => {
              if (metric.product_id) {
                cartAdditionsCount[metric.product_id] = (cartAdditionsCount[metric.product_id] || 0) + (metric.cart_adds || 0);
              }
            });
          }

          // Complementar com eventos brutos recentes (mesma lógica das views)
          const { data: cartEvents, error: cartEventsError } = await supabase
            .from('analytics_events')
            .select('product_id')
            .eq('seller_id', user.id)
            .eq('event_type', 'cart_add')
            .in('product_id', productIds)
            .gte('created_at', startDate.toISOString())
            .lte('created_at', endDate.toISOString());

          if (!cartEventsError && cartEvents) {
            const rawCartCount: Record<string, number> = {};
            cartEvents.forEach((event: any) => {
              if (event.product_id) {
                rawCartCount[event.product_id] = (rawCartCount[event.product_id] || 0) + 1;
              }
            });
            Object.keys(rawCartCount).forEach(productId => {
              const aggregated = cartAdditionsCount[productId] || 0;
              cartAdditionsCount[productId] = Math.max(aggregated, rawCartCount[productId]);
            });
          }
        } catch (error) {
          console.error('❌ Erro ao processar métricas do período:', error);
        }
      }

      return (data || []).map((product: any): SellerProduct => {
        const hasDiscount = !!product.sale_price && product.sale_price < product.price;
        const originalPrice = product.price;
        const currentPrice = product.sale_price || product.price;
        const discountPercentage = hasDiscount 
          ? ((originalPrice - currentPrice) / originalPrice) * 100 
          : 0;

        // Determinar status do estoque
        // Verificar se qualquer variação tem menos de 5 unidades disponíveis
        // EXCEÇÃO: Produtos "Peça Única" nunca devem ser marcados como estoque baixo
        let stockStatus: 'in_stock' | 'low_stock' | 'out_of_stock' = 'in_stock';
        const isUniquePiece = product.exclusivity_type === 'unique_piece';
        
        // Só considerar inventory ativo (cores removidas ficam is_active: false)
        const inventory = (product.inventory || []).filter((item: any) => item.is_active !== false);
        
        // Se não há inventory ou produto está sem estoque, usar lógica baseada em stock_quantity
        if (product.stock_quantity === 0 || !product.is_in_stock) {
          stockStatus = 'out_of_stock';
        } else if (inventory.length === 0) {
          // Produto sem variações configuradas - usar lógica antiga baseada no total
          // Produtos "Peça Única" não devem ser marcados como estoque baixo
          if (product.stock_quantity && product.stock_quantity < 5 && !isUniquePiece) {
            stockStatus = 'low_stock';
          }
        } else {
          // Produto com variações - inventory já está filtrado por is_active acima
          const activeInventory = inventory;
          
          // Se todas as variações estão sem estoque
          if (activeInventory.length === 0 || 
              activeInventory.every((item: any) => (item.available_quantity || 0) === 0)) {
            stockStatus = 'out_of_stock';
          } else {
            // Verificar se alguma variação tem menos de 5 unidades disponíveis
            // Produtos "Peça Única" não devem ser marcados como estoque baixo
            const hasLowStockVariation = !isUniquePiece && activeInventory.some(
              (item: any) => {
                const availableQty = item.available_quantity || 0;
                return availableQty > 0 && availableQty < 5;
              }
            );
            
            if (hasLowStockVariation) {
              stockStatus = 'low_stock';
            }
          }
        }

        // Garantir que categories seja um objeto único ou null
        const categoryData = Array.isArray(product.categories) 
          ? product.categories[0] || null
          : product.categories;

        // Extrair nível de qualidade
        const qualityData = Array.isArray(product.quality) 
          ? product.quality[0] || null
          : product.quality;
        // quality_levels pode ser um objeto ou array, tratar ambos os casos
        const qualityLevels = qualityData?.quality_levels as any;
        const qualityLevel = Array.isArray(qualityLevels) 
          ? qualityLevels[0]?.name || null
          : qualityLevels?.name || null;

        // Garantir que inventory tenha a propriedade quantity (apenas itens ativos)
        const inventoryWithQuantity = (product.inventory || [])
          .filter((item: any) => item.is_active !== false)
          .map((item: any) => ({
            ...item,
            quantity: item.quantity ?? item.available_quantity ?? 0
          }));

        // Garantir que quality seja um objeto único ou null
        let qualityDataFinal: any = Array.isArray(product.quality) 
          ? product.quality[0] || null
          : product.quality || null;
        
        // Garantir que quality_levels seja um objeto único, não array
        if (qualityDataFinal && qualityDataFinal.quality_levels) {
          const qualityLevels = qualityDataFinal.quality_levels;
          if (Array.isArray(qualityLevels)) {
            qualityDataFinal = {
              ...qualityDataFinal,
              quality_levels: qualityLevels[0] || null
            };
          }
        }

        return {
          ...product,
          categories: categoryData,
          inventory: inventoryWithQuantity,
          quality: qualityDataFinal,
          hasDiscount,
          discountPercentage,
          originalPrice,
          currentPrice,
          stockStatus,
          salesThisMonth: salesThisMonth[product.id] || 0,
          viewsThisMonth: viewsThisMonth[product.id] || 0, // Usar views do período (analytics_product_metrics)
          cartAdditionsThisMonth: cartAdditionsCount[product.id] || 0,
          totalFavorites: product.total_favorites_count || 0,
          qualityLevel,
          exclusivityType: product.exclusivity_type || null
        } as unknown as SellerProduct;
      });
    },
    enabled: !!user,
  });

  // Buscar estatísticas dos produtos
  const {
    data: stats,
    isLoading: isLoadingStats
  } = useQuery({
    queryKey: ['seller-products-stats', user?.id],
    queryFn: async (): Promise<ProductStats> => {
      if (!user) return {
        totalProducts: 0,
        activeProducts: 0,
        productsWithDiscount: 0,
        totalSales: 0,
        totalViews: 0,
        totalFavorites: 0,
        totalCartAdditions: 0,
        averagePrice: 0
      };

      const { data: sellerProfile } = await supabase
        .from('seller_profiles')
        .select('id')
        .eq('user_id', user.id)
        .single();

      const sellerId = sellerProfile?.id || user.id;

      const { data: products } = await supabase
        .from('products')
        .select('id, price, sale_price, status, total_favorites_count')
        .eq('seller_id', sellerId);

      if (!products) return {
        totalProducts: 0,
        activeProducts: 0,
        productsWithDiscount: 0,
        totalSales: 0,
        totalViews: 0,
        totalFavorites: 0,
        totalCartAdditions: 0,
        averagePrice: 0
      };

      const totalProducts = products.length;
      const activeProducts = products.filter(p => p.status === 'ACTIVE').length;
      const productsWithDiscount = products.filter(p => p.sale_price && p.sale_price < p.price).length;
      const totalFavorites = products.reduce((sum, p) => sum + (p.total_favorites_count || 0), 0);
      const averagePrice = products.length > 0
        ? products.reduce((sum, p) => sum + p.price, 0) / products.length
        : 0;

      // Buscar métricas do período (últimos 30 dias) de analytics_product_metrics
      const productIds = products
        .map((p: any) => p?.id)
        .filter((id: any): id is string => id !== undefined && id !== null);

      let totalSales = 0;
      let totalViews = 0;
      let totalCartAdditions = 0;

      if (productIds.length > 0) {
        try {
          const endDate = new Date();
          const startDate = new Date();
          startDate.setDate(startDate.getDate() - 30);
          const startDateStr = startDate.toISOString().split('T')[0];
          const endDateStr = endDate.toISOString().split('T')[0];

          const { data: metrics, error: metricsError } = await supabase
            .from('analytics_product_metrics')
            .select('product_id, views, sales, cart_adds')
            .eq('seller_id', user.id)
            .in('product_id', productIds)
            .gte('date', startDateStr)
            .lte('date', endDateStr);

          if (metricsError) {
            console.warn('⚠️ Erro ao buscar métricas do período:', metricsError);
          } else if (metrics) {
            totalViews = metrics.reduce((sum, m) => sum + (m.views || 0), 0);
            totalSales = metrics.reduce((sum, m) => sum + (m.sales || 0), 0);
            totalCartAdditions = metrics.reduce((sum, m) => sum + (m.cart_adds || 0), 0);
          }
        } catch (error) {
          console.error('❌ Erro ao processar métricas do período:', error);
        }
      }

      return {
        totalProducts,
        activeProducts,
        productsWithDiscount,
        totalSales,
        totalViews,
        totalFavorites,
        totalCartAdditions,
        averagePrice
      };
    },
    enabled: !!user,
  });

  // Ativar/Desativar produto
  const toggleProductStatus = useMutation({
    mutationFn: async ({ productId, status }: { productId: string; status: string }) => {
      // Mapear INACTIVE (usado na UI) para DISCONTINUED (valor do enum no banco)
      const dbStatus = status === 'INACTIVE' ? 'DISCONTINUED' : status;
      
      const { error } = await supabase
        .from('products')
        .update({ 
          status: dbStatus,
          updated_at: new Date().toISOString()
        })
        .eq('id', productId);

      if (error) {
        throw error;
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['seller-products'] });
      queryClient.invalidateQueries({ queryKey: ['seller-products-stats'] });
    },
  });

  // Deletar produto (e todas as imagens do bucket na pasta do produto)
  const deleteProduct = useMutation({
    mutationFn: async (productId: string) => {
      // 1. Buscar produto para obter seller_id (necessário para o path no Storage)
      const { data: product, error: productError } = await supabase
        .from('products')
        .select('seller_id')
        .eq('id', productId)
        .single();

      if (productError || !product?.seller_id) {
        // Se não achar o produto, seguir para delete no banco (pode já ter sido removido)
      } else {
        try {
          // 2. Listar e remover TODOS os arquivos na pasta do produto no Storage
          const folderPrefix = `seller/${product.seller_id}/products/${productId}/`;
          const { data: files, error: listError } = await supabase.storage
            .from('product-images')
            .list(folderPrefix, { limit: 1000 });

          if (!listError && files && files.length > 0) {
            const pathsToRemove = files
              .filter((f) => f.name)
              .map((f) => folderPrefix + f.name);
            if (pathsToRemove.length > 0) {
              await supabase.storage.from('product-images').remove(pathsToRemove);
            }
          }

          // 2b. Remover também pelos paths em product_images (caso algum arquivo esteja em outro path)
          const { data: images } = await supabase
            .from('product_images')
            .select('image')
            .eq('product_id', productId);

          if (images != null && images.length > 0) {
            const pathsFromDb = images
              .map((img) => img.image?.split('/product-images/')[1])
              .filter(Boolean) as string[];
            if (pathsFromDb.length > 0) {
              await supabase.storage.from('product-images').remove(pathsFromDb);
            }
          }
        } catch (storageErr) {
          // Não bloquear a deleção do produto se o Storage falhar
          console.warn('[deleteProduct] Erro ao limpar Storage:', storageErr);
        }
      }

      // 3. Deletar o produto (cascade deleta product_images e outras referências)
      const { error } = await supabase
        .from('products')
        .delete()
        .eq('id', productId);

      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['seller-products'] });
      queryClient.invalidateQueries({ queryKey: ['seller-products-stats'] });
    },
  });

  /**
   * Prepara um produto existente para edição, hidratando todos os campos do wizard.
   *
   * @param productId  ID do produto a editar.
   * @param bypassSellerFilter  Quando `true`, pula tanto o lookup em `seller_profiles`
   *   quanto o filtro `.eq('seller_id', ...)`. Use APENAS em contextos admin verificados
   *   (rota `/admin/produtos/editar/:id`). RLS no banco continua sendo a barreira de
   *   segurança principal — esta flag só evita o filtro client-side.
   */
  const prepareProductForEdit = useMutation({
    mutationFn: async ({ productId, bypassSellerFilter = false }: { productId: string; bypassSellerFilter?: boolean }) => {
      if (!user) {
        throw new Error('Usuário não autenticado');
      }

      let sellerId: string = user.id;

      if (!bypassSellerFilter) {
        // Buscar seller_profile para obter o ID correto
        const { data: sellerProfile, error: profileError } = await supabase
          .from('seller_profiles')
          .select('id')
          .eq('user_id', user.id)
          .single();

        sellerId = profileError || !sellerProfile ? user.id : sellerProfile.id;
      }

      // Buscar produto original com todos os dados
      // IMPORTANTE: Filtrar por seller_id para garantir que o produto pertence ao vendedor
      // IMPORTANTE: Especificar explicitamente a foreign key para product_exclusivity usando !product_id
      let productQuery = supabase
        .from('products')
        .select(`
          *,
          images:product_images(*),
          inventory:product_inventory(
            *,
            standard_colors:standard_color_id(id, name, hex_code),
            seller_custom_colors:seller_custom_color_id(id, name, hex_code)
          ),
          category:category_id(id, name),
          subcategory:subcategory_id(id, name),
          quality:product_quality(
            id,
            product_id,
            quality_level_id,
            fabric_id,
            grammage_weight,
            grammage_unit,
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
            ),
            finishing:product_quality_finishing(
              id,
              finishing_id,
              product_quality_id
            ),
            performance:product_quality_performance(
              id,
              performance_id,
              product_quality_id
            ),
            construction:product_quality_construction(
              id,
              construction_id,
              product_quality_id
            )
          ),
          seller_profile:seller_profiles(id, brand_name, slug)
        `)
        .eq('id', productId);

      if (!bypassSellerFilter) {
        productQuery = productQuery.eq('seller_id', sellerId);
      }

      const { data: originalProduct, error: fetchError } = await productQuery.single();

      if (fetchError) {
        if (fetchError.code === 'PGRST116') {
          throw new Error('Produto não encontrado ou você não tem permissão para editá-lo');
        }
        throw new Error(`Erro ao buscar produto: ${fetchError.message}`);
      }

      if (!originalProduct) {
        throw new Error('Produto não encontrado ou você não tem permissão para editá-lo');
      }

      // Só usar inventory ativo (cores removidas ficam is_active: false)
      if (Array.isArray(originalProduct.inventory)) {
        originalProduct.inventory = originalProduct.inventory.filter((inv: any) => inv.is_active !== false);
      }

      // ✅ CORREÇÃO CRÍTICA: Sempre buscar quality separadamente com queries individuais
      // O PostgREST pode ter problemas com relacionamentos muito aninhados + RLS
      const { data: qualitySimple } = await supabase
        .from('product_quality')
        .select('id, product_id, fabric_id, grammage_weight, grammage_unit')
        .eq('product_id', productId);
      
      // Se a query simples funcionou, buscar com relacionamentos
      let qualityData = null;
      if (qualitySimple && qualitySimple.length > 0) {
        const qualityId = qualitySimple[0].id;
        
        // Buscar com relacionamentos
        const { data: qualityMain } = await supabase
          .from('product_quality')
          .select(`
            id,
            product_id,
            quality_level_id,
            fabric_id,
            grammage_weight,
            grammage_unit,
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
          `)
          .eq('product_id', productId)
          .maybeSingle();
        
        if (qualityMain) {
          // Buscar finishing, performance e construction separadamente
          const { data: finishingData } = await supabase
            .from('product_quality_finishing')
            .select('id, finishing_id')
            .eq('product_quality_id', qualityId);
          
          const { data: performanceData } = await supabase
            .from('product_quality_performance')
            .select('id, performance_id')
            .eq('product_quality_id', qualityId);
          
          const { data: constructionData } = await supabase
            .from('product_quality_construction')
            .select('id, construction_id')
            .eq('product_quality_id', qualityId);
          
          // Montar objeto quality completo - MESMA LÓGICA DO DIAGNÓSTICO
          const qualityDataObject = {
            ...qualityMain,
            finishing: finishingData || [],
            performance: performanceData || [],
            construction: constructionData || []
          };
          
          // Converter para array para compatibilidade com código existente
          qualityData = [qualityDataObject];
        } else {
          // Usar dados simples como fallback
          qualityData = qualitySimple;
        }
      } else {
        // Tentar usar quality da query principal como fallback
        qualityData = originalProduct.quality;
      }
      
      // Atualizar originalProduct.quality com os dados buscados
      originalProduct.quality = qualityData;

      // Função auxiliar para converter strings numéricas do Supabase para números
      // O Supabase retorna campos numeric como strings, então precisamos converter
      const convertToNumber = (value: any): number | null => {
        if (value == null || value === '') {
          return null;
        }
        const num = typeof value === 'string' ? parseFloat(value) : Number(value);
        return isNaN(num) ? null : num;
      };
      
      // Converter dados de shipping
      const convertedWeight = convertToNumber(originalProduct.weight);
      const convertedLength = convertToNumber(originalProduct.package_length);
      const convertedWidth = convertToNumber(originalProduct.package_width);
      const convertedHeight = convertToNumber(originalProduct.package_height);

      // Preparar dados para o wizard (formato WizardData) - MANTENDO TODOS OS DADOS ORIGINAIS
      const wizardData: any = {
        // ID do produto para edição
        editingProductId: productId,

        // Dados do seller (para exibição no badge admin)
        brandName: originalProduct.seller_profile?.brand_name ?? null,
        sellerSlug: originalProduct.seller_profile?.slug ?? null,

        // IMPORTANTE: sellerId é necessário para carregar cores customizadas
        sellerId: sellerId,
        
        // Informações básicas
        name: originalProduct.name,
        description: originalProduct.description || '',
        price: originalProduct.price || 0,
        cuidadosConservacao: originalProduct.cuidados_conservacao || '',
        tipoEstampa: originalProduct.tipo_estampa || '',
        
        // Gênero, categoria, subcategoria
        gender: originalProduct.gender,
        categoryId: originalProduct.category_id,
        categoryName: originalProduct.category?.name || null,
        subcategoryId: originalProduct.subcategory_id,
        subcategoryName: originalProduct.subcategory?.name || null,
        
        // Tamanhos
        // size_data pode vir como JSON string ou array
        selectedSizes: (() => {
          const sizeData = originalProduct.size_data;
          if (!sizeData) return [];
          if (Array.isArray(sizeData)) return sizeData;
          if (typeof sizeData === 'string') {
            try {
              return JSON.parse(sizeData);
            } catch (e) {
              console.warn('Erro ao parsear size_data:', e);
              return [];
            }
          }
          return [];
        })(),
        sizeTableId: originalProduct.size_chart_id,
        subcategorySizeTableId: originalProduct.subcategory_size_chart_id,
        selectedSizeTable: originalProduct.size_chart_id || originalProduct.subcategory_size_chart_id || undefined,
        selectedSizeTableType: originalProduct.subcategory_size_chart_id ? 'subcategory' : (originalProduct.size_chart_id ? 'category' : undefined),
        
        // Cores: serão definidas pelo inventory ativo abaixo (fonte única de verdade)
        selectedColors: [],
        colorImages: Array.isArray(originalProduct.color_images) ? originalProduct.color_images : [],
        colorImageOrder: originalProduct.color_images && !Array.isArray(originalProduct.color_images) && typeof originalProduct.color_images === 'object' ? originalProduct.color_images : undefined,
        colorVariants: originalProduct.color_variants || [],

        // Envio - Agrupar em shippingData para o ShippingStep
        shippingData: {
          weight: convertedWeight,
          packageLength: convertedLength,
          packageWidth: convertedWidth,
          packageHeight: convertedHeight,
        },
        weight: convertedWeight,
        packageLength: convertedLength,
        packageWidth: convertedWidth,
        packageHeight: convertedHeight,
        packageType: originalProduct.package_type,
        fragility: originalProduct.fragility,
        shippingInstructions: originalProduct.shipping_instructions,

        // Sob demanda
        isOnDemand: originalProduct.is_on_demand || false,
        productionDays: originalProduct.production_days ?? undefined,

        // Qualidade
        qualityLevel: null,
        fabricId: null,
        finishingIds: [],
        performanceIds: [],
        constructionIds: [],
        grammage: null,
        qualitySelection: {
          fabricId: null,
          finishingIds: [],
          performanceIds: [],
          constructionIds: [],
        },
        
        // Estoque (inventory será mapeado depois)
        inventory: [],
        
        // Status (manter status original)
        status: originalProduct.status || 'DRAFT',
        
        // Imagens (sempre incluir para edição)
        originalImages: originalProduct.images || [],
      };

      // Mapear qualidade se existir - TODOS OS CAMPOS DETALHADOS
      // Usar qualityData que pode ter vindo da query principal ou da query separada
      const hasQualityData = qualityData && 
        (Array.isArray(qualityData) ? qualityData.length > 0 : true) &&
        qualityData !== null &&
        qualityData !== undefined;

      if (hasQualityData) {
        // Se quality não é array, converter para array
        const qualityArray = Array.isArray(qualityData) 
          ? qualityData 
          : [qualityData];
        
        if (qualityArray.length > 0) {
          const quality = qualityArray[0];
          
          // ✅ USAR MESMA LÓGICA DO DIAGNÓSTICO QUE FUNCIONA
          // Mapear fabric_id - pode estar diretamente ou dentro de fabric_matrix
          const fabricId = quality.fabric_id || quality.fabric_matrix?.id || null;
          
          // Mapear grammage_weight e grammage_unit (não grammage_points)
          const grammageWeight = quality.grammage_weight ? convertToNumber(quality.grammage_weight) : null;
          const grammageUnit = quality.grammage_unit || null;
          
          // ✅ USAR MESMA LÓGICA DO DIAGNÓSTICO: .map((f: any) => f.finishing_id).filter((id: any) => id)
          let finishingIds: string[] = [];
          if (quality.finishing && Array.isArray(quality.finishing)) {
            finishingIds = quality.finishing
              .map((f: any) => f.finishing_id)
              .filter((id: any) => id);
          }
          
          // ✅ USAR MESMA LÓGICA DO DIAGNÓSTICO
          let performanceIds: string[] = [];
          if (quality.performance && Array.isArray(quality.performance)) {
            performanceIds = quality.performance
              .map((p: any) => p.performance_id)
              .filter((id: any) => id);
          }
          
          // ✅ USAR MESMA LÓGICA DO DIAGNÓSTICO
          let constructionIds: string[] = [];
          if (quality.construction && Array.isArray(quality.construction)) {
            constructionIds = quality.construction
              .map((c: any) => c.construction_id)
              .filter((id: any) => id);
          }
          
          const displayName = quality.quality_levels?.display_name || quality.quality_levels?.name || null;
          // ✅ CRIAR qualitySelection EXATAMENTE COMO NO DIAGNÓSTICO
          wizardData.qualitySelection = {
            fabricId: fabricId,
            finishingIds: finishingIds,
            performanceIds: performanceIds,
            constructionIds: constructionIds,
            grammageWeight: grammageWeight || undefined,
            grammageUnit: grammageUnit as 'GSM' | 'OZ' | undefined,
            finalQualityLevelName: displayName ?? undefined,
          };
          
          // Manter campos individuais para compatibilidade
          wizardData.qualityLevel = quality.quality_levels?.name || null;
          wizardData.fabricId = fabricId;
          wizardData.finishingIds = finishingIds;
          wizardData.performanceIds = performanceIds;
          wizardData.constructionIds = constructionIds;
          wizardData.grammage = grammageWeight; // Para compatibilidade
        }
      } else {
        // Inicializar qualitySelection vazio se não houver qualidade
        wizardData.qualitySelection = {
          fabricId: null,
          finishingIds: [],
          performanceIds: [],
          constructionIds: [],
        };
      }

      // Mapear inventory para o formato do wizard (MANTENDO quantidades originais)
      // IMPORTANTE: O wizard espera stockEntries, não inventory
      if (originalProduct.inventory && Array.isArray(originalProduct.inventory) && originalProduct.inventory.length > 0) {
        const mappedInventory = originalProduct.inventory.map((inv: any) => {
          // Buscar hex da cor (standard ou custom)
          let colorHex = '#000000'; // Fallback
          
          if (inv.standard_colors && inv.standard_colors.hex_code) {
            colorHex = inv.standard_colors.hex_code;
          } else if (inv.seller_custom_colors && inv.seller_custom_colors.hex_code) {
            colorHex = inv.seller_custom_colors.hex_code;
          }
          
          return {
            sizeTableId: inv.size_table_id,
            subcategorySizeTableId: inv.subcategory_size_table_id,
            sizeName: inv.size_name,
            standardColorId: inv.standard_color_id,
            sellerCustomColorId: inv.seller_custom_color_id,
            colorId: inv.standard_color_id || inv.seller_custom_color_id, // Usar o ID correto
            colorName: inv.color_name,
            colorHex: colorHex, // ✅ Pegar do relacionamento
            quantity: inv.quantity || inv.available_quantity || 0, // MANTER quantidade original
            isActive: inv.is_active !== false, // Default true se não especificado
          };
        });
        
        wizardData.inventory = mappedInventory;
        wizardData.stockEntries = mappedInventory; // DUPLICAR para stockEntries que é o esperado

        // Tamanhos: do inventory ativo (já filtrado)
        if ((!wizardData.selectedSizes || wizardData.selectedSizes.length === 0) && originalProduct.inventory.length > 0) {
          const uniqueSizes = [...new Set(originalProduct.inventory
            .map((inv: any) => inv.size_name)
            .filter((size: any) => size && size.trim() !== '')
          )];
          if (uniqueSizes.length > 0) wizardData.selectedSizes = uniqueSizes;
        }

        // Cores: SEMPRE do inventory ativo (fonte única — evita color_data desatualizado)
        const uniqueColors = [...new Set(originalProduct.inventory
          .map((inv: any) => inv.standard_color_id || inv.seller_custom_color_id)
          .filter((color: any) => color && (typeof color === 'string' ? color.trim() !== '' : true))
        )];
        if (uniqueColors.length > 0) wizardData.selectedColors = uniqueColors;
      }

      // Fallback: se não tinha inventory, usar color_data
      if ((!wizardData.selectedColors || wizardData.selectedColors.length === 0) && originalProduct.color_data) {
        const colorData = originalProduct.color_data;
        if (Array.isArray(colorData)) wizardData.selectedColors = colorData;
        else if (typeof colorData === 'string') {
          try {
            wizardData.selectedColors = JSON.parse(colorData) || [];
          } catch (e) {
            wizardData.selectedColors = [];
          }
        }
      }

      // Garantir que size_data e color_data sejam arrays (podem vir como JSON string)
      if (wizardData.selectedSizes && typeof wizardData.selectedSizes === 'string') {
        try {
          wizardData.selectedSizes = JSON.parse(wizardData.selectedSizes);
        } catch (e) {
          console.warn('Erro ao parsear size_data:', e);
          wizardData.selectedSizes = [];
        }
      }
      if (wizardData.selectedColors && typeof wizardData.selectedColors === 'string') {
        try {
          wizardData.selectedColors = JSON.parse(wizardData.selectedColors);
        } catch (e) {
          console.warn('Erro ao parsear color_data:', e);
          wizardData.selectedColors = [];
        }
      }

      // Salvar dados no localStorage para o wizard carregar
      localStorage.setItem('product_edit_data', JSON.stringify(wizardData));
      
      return { success: true };
    },
  });

  const prepareProductDuplication = useMutation({
    mutationFn: async ({
      productId,
      newName,
      copyImages,
      copyStock = true,
      newPrice,
    }: {
      productId: string;
      newName: string;
      copyImages: boolean;
      copyStock?: boolean;
      newPrice?: number;
    }) => {
      if (!user) {
        throw new Error('Usuário não autenticado');
      }

      // Buscar seller_profile para obter o ID correto (mesma lógica da edição)
      const { data: sellerProfile, error: profileError } = await supabase
        .from('seller_profiles')
        .select('id')
        .eq('user_id', user.id)
        .single();

      const sellerId = profileError || !sellerProfile ? user.id : sellerProfile.id;

      // Buscar produto original com todos os dados
      // IMPORTANTE: Especificar explicitamente a foreign key para product_exclusivity usando !product_id
      const { data: originalProduct, error: fetchError } = await supabase
        .from('products')
        .select(`
          *,
          images:product_images(*),
          inventory:product_inventory(
            *,
            standard_colors:standard_color_id(id, name, hex_code),
            seller_custom_colors:seller_custom_color_id(id, name, hex_code)
          ),
          category:category_id(id, name),
          subcategory:subcategory_id(id, name),
          quality:product_quality(
            id,
            product_id,
            quality_level_id,
            fabric_id,
            grammage_weight,
            grammage_unit,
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
            ),
            finishing:product_quality_finishing(
              id,
              finishing_id,
              product_quality_id
            ),
            performance:product_quality_performance(
              id,
              performance_id,
              product_quality_id
            ),
            construction:product_quality_construction(
              id,
              construction_id,
              product_quality_id
            )
          )
        `)
        .eq('id', productId)
        .single();

      if (fetchError || !originalProduct) {
        throw new Error('Produto não encontrado');
      }

      // Só usar inventory ativo (cores removidas ficam is_active: false)
      if (Array.isArray(originalProduct.inventory)) {
        originalProduct.inventory = originalProduct.inventory.filter((inv: any) => inv.is_active !== false);
      }

      // ✅ CORREÇÃO: Sempre buscar quality separadamente com queries individuais (mesma lógica da edição)
      // O PostgREST pode ter problemas com relacionamentos muito aninhados + RLS
      const { data: qualitySimple } = await supabase
        .from('product_quality')
        .select('id, product_id, fabric_id, grammage_weight, grammage_unit')
        .eq('product_id', productId);
      
      // Se a query simples funcionou, buscar com relacionamentos
      let qualityData = null;
      if (qualitySimple && qualitySimple.length > 0) {
        const qualityId = qualitySimple[0].id;
        
        // Buscar com relacionamentos
        const { data: qualityMain } = await supabase
          .from('product_quality')
          .select(`
            id,
            product_id,
            quality_level_id,
            fabric_id,
            grammage_weight,
            grammage_unit,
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
          `)
          .eq('product_id', productId)
          .maybeSingle();
        
        if (qualityMain) {
          // Buscar finishing, performance e construction separadamente
          const { data: finishingData } = await supabase
            .from('product_quality_finishing')
            .select('id, finishing_id')
            .eq('product_quality_id', qualityId);
          
          const { data: performanceData } = await supabase
            .from('product_quality_performance')
            .select('id, performance_id')
            .eq('product_quality_id', qualityId);
          
          const { data: constructionData } = await supabase
            .from('product_quality_construction')
            .select('id, construction_id')
            .eq('product_quality_id', qualityId);
          
          // Montar objeto quality completo - MESMA LÓGICA DA EDIÇÃO
          const qualityDataObject = {
            ...qualityMain,
            finishing: finishingData || [],
            performance: performanceData || [],
            construction: constructionData || []
          };
          
          // Converter para array para compatibilidade com código existente
          qualityData = [qualityDataObject];
        } else {
          // Usar dados simples como fallback
          qualityData = qualitySimple;
        }
      } else {
        // Tentar usar quality da query principal como fallback
        qualityData = originalProduct.quality;
      }
      
      // Atualizar originalProduct.quality com os dados buscados
      originalProduct.quality = qualityData;

      // Função auxiliar para converter strings numéricas do Supabase para números
      const convertToNumber = (value: any): number | null => {
        if (value == null || value === '') return null;
        const num = typeof value === 'string' ? parseFloat(value) : Number(value);
        return isNaN(num) ? null : num;
      };
      
      // Converter dados de shipping
      const convertedWeight = convertToNumber(originalProduct.weight);
      const convertedLength = convertToNumber(originalProduct.package_length);
      const convertedWidth = convertToNumber(originalProduct.package_width);
      const convertedHeight = convertToNumber(originalProduct.package_height);

      // Preparar dados para o wizard (formato WizardData) - MESMA LÓGICA DA EDIÇÃO
      const wizardData: any = {
        // IMPORTANTE: sellerId é necessário para carregar cores customizadas
        sellerId: sellerId,
        
        // Informações básicas
        name: newName,
        description: originalProduct.description || '',
        price: newPrice !== undefined ? newPrice : (originalProduct.price || 0),
        cuidadosConservacao: originalProduct.cuidados_conservacao || '',
        tipoEstampa: originalProduct.tipo_estampa || '',
        
        // Gênero, categoria, subcategoria
        gender: originalProduct.gender,
        categoryId: originalProduct.category_id,
        categoryName: originalProduct.category?.name || null,
        subcategoryId: originalProduct.subcategory_id,
        subcategoryName: originalProduct.subcategory?.name || null,
        
        // Tamanhos
        // size_data pode vir como JSON string ou array
        selectedSizes: (() => {
          const sizeData = originalProduct.size_data;
          if (!sizeData) return [];
          if (Array.isArray(sizeData)) return sizeData;
          if (typeof sizeData === 'string') {
            try {
              return JSON.parse(sizeData);
            } catch (e) {
              console.warn('Erro ao parsear size_data na duplicação:', e);
              return [];
            }
          }
          return [];
        })(),
        sizeTableId: originalProduct.size_chart_id,
        subcategorySizeTableId: originalProduct.subcategory_size_chart_id,
        selectedSizeTable: originalProduct.size_chart_id || originalProduct.subcategory_size_chart_id || undefined,
        selectedSizeTableType: originalProduct.subcategory_size_chart_id ? 'subcategory' : (originalProduct.size_chart_id ? 'category' : undefined),
        
        // Cores
        // color_data pode vir como JSON string ou array
        // Cores: serão definidas pelo inventory ativo abaixo (mesma lógica da edição)
        selectedColors: [],
        colorImages: Array.isArray(originalProduct.color_images) ? originalProduct.color_images : [],
        colorImageOrder: originalProduct.color_images && !Array.isArray(originalProduct.color_images) && typeof originalProduct.color_images === 'object' ? originalProduct.color_images : undefined,
        colorVariants: originalProduct.color_variants || [],

        // Envio - Agrupar em shippingData para o ShippingStep (mesma lógica da edição)
        shippingData: {
          weight: convertedWeight,
          packageLength: convertedLength,
          packageWidth: convertedWidth,
          packageHeight: convertedHeight,
        },
        weight: convertedWeight,
        packageLength: convertedLength,
        packageWidth: convertedWidth,
        packageHeight: convertedHeight,
        packageType: originalProduct.package_type,
        fragility: originalProduct.fragility,
        shippingInstructions: originalProduct.shipping_instructions,

        // Sob demanda
        isOnDemand: originalProduct.is_on_demand || false,
        productionDays: originalProduct.production_days ?? undefined,

        // Qualidade - Inicializar campos (serão preenchidos depois)
        qualityLevel: null,
        fabricId: null,
        finishingIds: [],
        performanceIds: [],
        constructionIds: [],
        grammage: null,
        qualitySelection: {
          fabricId: null,
          finishingIds: [],
          performanceIds: [],
          constructionIds: [],
        },
        
        // Estoque (inventory será mapeado depois)
        inventory: [],
        
        // Status
        status: 'DRAFT',
        
        // Imagens (se copyImages = true, serão copiadas depois)
        copyImages: copyImages,
        originalImages: copyImages ? (originalProduct.images || []) : [],
      };

      // Mapear qualidade se existir - TODOS OS CAMPOS DETALHADOS (MESMA LÓGICA DA EDIÇÃO)
      // Usar qualityData que pode ter vindo da query principal ou da query separada
      const hasQualityData = qualityData && 
        (Array.isArray(qualityData) ? qualityData.length > 0 : true) &&
        qualityData !== null &&
        qualityData !== undefined;

      if (hasQualityData) {
        // Se quality não é array, converter para array
        const qualityArray = Array.isArray(qualityData) 
          ? qualityData 
          : [qualityData];
        
        if (qualityArray.length > 0) {
          const quality = qualityArray[0];
          
          // ✅ USAR MESMA LÓGICA DA EDIÇÃO QUE FUNCIONA
          // Mapear fabric_id - pode estar diretamente ou dentro de fabric_matrix
          const fabricId = quality.fabric_id || quality.fabric_matrix?.id || null;
          
          // Mapear grammage_weight e grammage_unit (não grammage_points)
          const grammageWeight = quality.grammage_weight ? convertToNumber(quality.grammage_weight) : null;
          const grammageUnit = quality.grammage_unit || null;
          
          // ✅ USAR MESMA LÓGICA DA EDIÇÃO: .map((f: any) => f.finishing_id).filter((id: any) => id)
          let finishingIds: string[] = [];
          if (quality.finishing && Array.isArray(quality.finishing)) {
            finishingIds = quality.finishing
              .map((f: any) => f.finishing_id)
              .filter((id: any) => id);
          }
          
          // ✅ USAR MESMA LÓGICA DA EDIÇÃO
          let performanceIds: string[] = [];
          if (quality.performance && Array.isArray(quality.performance)) {
            performanceIds = quality.performance
              .map((p: any) => p.performance_id)
              .filter((id: any) => id);
          }
          
          // ✅ USAR MESMA LÓGICA DA EDIÇÃO
          let constructionIds: string[] = [];
          if (quality.construction && Array.isArray(quality.construction)) {
            constructionIds = quality.construction
              .map((c: any) => c.construction_id)
              .filter((id: any) => id);
          }
          
          const displayName = quality.quality_levels?.display_name || quality.quality_levels?.name || null;
          const levelName = quality.quality_levels?.name || null;
          // ✅ CRIAR qualitySelection EXATAMENTE COMO NA EDIÇÃO (incluir finalQualityLevelName para evitar fallback Alta Qualidade no submit)
          wizardData.qualitySelection = {
            fabricId: fabricId,
            finishingIds: finishingIds,
            performanceIds: performanceIds,
            constructionIds: constructionIds,
            grammageWeight: grammageWeight || undefined,
            grammageUnit: grammageUnit as 'GSM' | 'OZ' | undefined,
            finalQualityLevelName: displayName ?? undefined,
          };
          // Nível salvo no produto original: no submit, se usuário só trocar tecido, usar este nível em vez de recalc por pontos (evita Premium quando DB tem mais IDs que o nível exibido)
          wizardData.originalQualityLevelNameFromDuplicate = levelName;
          wizardData.qualityParamsUnchangedFromDuplicate = true;
          
          // Manter campos individuais para compatibilidade
          wizardData.qualityLevel = quality.quality_levels?.name || null;
          wizardData.fabricId = fabricId;
          wizardData.finishingIds = finishingIds;
          wizardData.performanceIds = performanceIds;
          wizardData.constructionIds = constructionIds;
          wizardData.grammage = grammageWeight; // Para compatibilidade
        }
      } else {
        // Inicializar qualitySelection vazio se não houver qualidade
        wizardData.qualitySelection = {
          fabricId: null,
          finishingIds: [],
          performanceIds: [],
          constructionIds: [],
        };
      }

      // Mapear inventory para o formato do wizard (MESMA LÓGICA DA EDIÇÃO)
      // IMPORTANTE: O wizard espera stockEntries, não inventory
      if (originalProduct.inventory && Array.isArray(originalProduct.inventory) && originalProduct.inventory.length > 0) {
        const mappedInventory = originalProduct.inventory.map((inv: any) => {
          // Buscar hex da cor (standard ou custom)
          let colorHex = '#000000'; // Fallback
          
          if (inv.standard_colors && inv.standard_colors.hex_code) {
            colorHex = inv.standard_colors.hex_code;
          } else if (inv.seller_custom_colors && inv.seller_custom_colors.hex_code) {
            colorHex = inv.seller_custom_colors.hex_code;
          }
          
          return {
            sizeTableId: inv.size_table_id,
            subcategorySizeTableId: inv.subcategory_size_table_id,
            sizeName: inv.size_name,
            standardColorId: inv.standard_color_id,
            sellerCustomColorId: inv.seller_custom_color_id,
            colorId: inv.standard_color_id || inv.seller_custom_color_id, // Usar o ID correto
            colorName: inv.color_name,
            colorHex: colorHex, // ✅ Pegar do relacionamento
            quantity: copyStock ? (inv.quantity || 0) : 0,
            isActive: inv.is_active !== false, // Default true se não especificado
          };
        });
        
        wizardData.inventory = mappedInventory;
        wizardData.stockEntries = mappedInventory; // DUPLICAR para stockEntries que é o esperado

        // Tamanhos: do inventory ativo
        if ((!wizardData.selectedSizes || wizardData.selectedSizes.length === 0) && originalProduct.inventory.length > 0) {
          const uniqueSizes = [...new Set(originalProduct.inventory
            .map((inv: any) => inv.size_name)
            .filter((size: any) => size && size.trim() !== '')
          )];
          if (uniqueSizes.length > 0) wizardData.selectedSizes = uniqueSizes;
        }

        // Cores: SEMPRE do inventory ativo (mesma lógica da edição)
        const uniqueColors = [...new Set(originalProduct.inventory
          .map((inv: any) => inv.standard_color_id || inv.seller_custom_color_id)
          .filter((color: any) => color && (typeof color === 'string' ? color.trim() !== '' : true))
        )];
        if (uniqueColors.length > 0) wizardData.selectedColors = uniqueColors;
      }

      // Fallback: se não tinha inventory, usar color_data
      if ((!wizardData.selectedColors || wizardData.selectedColors.length === 0) && originalProduct.color_data) {
        const colorData = originalProduct.color_data;
        if (Array.isArray(colorData)) wizardData.selectedColors = colorData;
        else if (typeof colorData === 'string') {
          try {
            wizardData.selectedColors = JSON.parse(colorData) || [];
          } catch (e) {
            wizardData.selectedColors = [];
          }
        }
      }

      // Garantir que size_data e color_data sejam arrays (podem vir como JSON string)
      if (wizardData.selectedSizes && typeof wizardData.selectedSizes === 'string') {
        try {
          wizardData.selectedSizes = JSON.parse(wizardData.selectedSizes);
        } catch (e) {
          console.warn('Erro ao parsear size_data:', e);
          wizardData.selectedSizes = [];
        }
      }
      if (wizardData.selectedColors && typeof wizardData.selectedColors === 'string') {
        try {
          wizardData.selectedColors = JSON.parse(wizardData.selectedColors);
        } catch (e) {
          console.warn('Erro ao parsear color_data:', e);
          wizardData.selectedColors = [];
        }
      }

      // ✅ DEBUG: Verificar se qualitySelection está sendo salvo corretamente
      console.log('🔵 prepareProductDuplication - Dados ANTES de salvar no localStorage:', {
        hasQualitySelection: !!wizardData.qualitySelection,
        qualitySelection: wizardData.qualitySelection,
        fabricId: wizardData.qualitySelection?.fabricId,
        finishingIds: wizardData.qualitySelection?.finishingIds?.length || 0,
        performanceIds: wizardData.qualitySelection?.performanceIds?.length || 0,
        constructionIds: wizardData.qualitySelection?.constructionIds?.length || 0,
        grammageWeight: wizardData.qualitySelection?.grammageWeight,
        grammageUnit: wizardData.qualitySelection?.grammageUnit,
        hasQualityData,
        qualityDataLength: qualityData ? (Array.isArray(qualityData) ? qualityData.length : 1) : 0
      });
      
      // Salvar dados no localStorage para o wizard carregar
      localStorage.setItem('product_duplication_data', JSON.stringify(wizardData));
      
      // ✅ DEBUG: Verificar se foi salvo corretamente
      const savedData = localStorage.getItem('product_duplication_data');
      if (savedData) {
        const parsed = JSON.parse(savedData);
        console.log('🔵 prepareProductDuplication - Dados DEPOIS de salvar no localStorage:', {
          hasQualitySelection: !!parsed.qualitySelection,
          qualitySelection: parsed.qualitySelection,
          fabricId: parsed.qualitySelection?.fabricId,
          finishingIds: parsed.qualitySelection?.finishingIds?.length || 0,
          performanceIds: parsed.qualitySelection?.performanceIds?.length || 0,
          constructionIds: parsed.qualitySelection?.constructionIds?.length || 0,
        });
      }
      
      return { success: true };
    },
  });

  // Aplicar filtros adicionais
  const filteredProducts = products.filter(product => {
    if (filters.hasDiscount !== undefined && product.hasDiscount !== filters.hasDiscount) {
      return false;
    }
    if (filters.stockStatus && product.stockStatus !== filters.stockStatus) {
      return false;
    }
    return true;
  });

  return {
    products: filteredProducts,
    stats,
    isLoading: isLoading || isLoadingStats,
    error,
    refetch,
    toggleProductStatus: toggleProductStatus.mutateAsync,
    deleteProduct: deleteProduct.mutateAsync,
    prepareProductDuplication: prepareProductDuplication.mutateAsync,
    prepareProductForEdit: prepareProductForEdit.mutateAsync,
    isToggling: toggleProductStatus.isPending,
    isDeleting: deleteProduct.isPending,
    isDuplicating: prepareProductDuplication.isPending,
    isPreparingEdit: prepareProductForEdit.isPending
  };
}
