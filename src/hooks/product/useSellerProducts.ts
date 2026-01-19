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

      // Filtro de múltiplos gêneros
      if (filters.genders && filters.genders.length > 0) {
        query = query.in('gender', filters.genders);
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
      
      let viewsThisMonth: Record<string, number> = {};
      let cartAdditionsCount: Record<string, number> = {};
      
      if (productIds.length > 0) {
        try {
          // Calcular período (últimos 30 dias)
          const endDate = new Date();
          const startDate = new Date();
          startDate.setDate(startDate.getDate() - 30);
          const startDateStr = startDate.toISOString().split('T')[0];
          const endDateStr = endDate.toISOString().split('T')[0];

          // ===== BUSCAR VIEWS DE analytics_product_metrics (FONTE PRINCIPAL) =====
          const { data: productMetrics, error: metricsError } = await supabase
            .from('analytics_product_metrics')
            .select('product_id, views, date')
            .eq('seller_id', user.id) // seller_id em analytics_product_metrics é user.id
            .in('product_id', productIds)
            .gte('date', startDateStr)
            .lte('date', endDateStr);

          if (metricsError) {
            console.warn('⚠️ Erro ao buscar views do período (analytics_product_metrics):', metricsError);
          } else if (productMetrics) {
            // Agregar views por produto (soma de todos os dias do período)
            productMetrics.forEach((metric: any) => {
              if (metric.product_id) {
                viewsThisMonth[metric.product_id] = (viewsThisMonth[metric.product_id] || 0) + (metric.views || 0);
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

          // ===== BUSCAR ADIÇÕES AO CARRINHO (analytics_events) =====
          // IMPORTANTE: Buscar TODOS os eventos de cart_add dos produtos do vendedor
          // O seller_id em analytics_events é o user.id do VENDEDOR do produto (não do cliente que adicionou)
          const { data: analyticsData, error: analyticsError } = await supabase
            .from('analytics_events')
            .select('product_id, seller_id')
            .eq('event_type', 'cart_add')
            .in('product_id', productIds);

          if (analyticsError) {
            console.warn('⚠️ Erro ao buscar adições ao carrinho (analytics_events):', analyticsError);
          } else if (analyticsData) {
            // Filtrar apenas eventos onde o seller_id corresponde ao user.id do vendedor
            const filteredEvents = analyticsData.filter((event: any) => {
              return event.seller_id === user.id;
            });

            // Contar eventos de cart_add por produto (histórico completo)
            filteredEvents.forEach((event: any) => {
              if (event.product_id) {
                cartAdditionsCount[event.product_id] = (cartAdditionsCount[event.product_id] || 0) + 1;
              }
            });
            
            // Debug em desenvolvimento
            if (__DEV__) {
              console.log('🛒 Adições ao carrinho encontradas (analytics_events):', {
                totalEvents: analyticsData.length,
                filteredEvents: filteredEvents.length,
                productsWithAdditions: Object.keys(cartAdditionsCount).length,
                counts: cartAdditionsCount,
                sellerId: user.id
              });
            }
          } else {
            if (__DEV__) {
              console.warn('⚠️ Nenhum evento de cart_add encontrado em analytics_events.');
            }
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
        
        const inventory = product.inventory || [];
        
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
          // Produto com variações - verificar cada variação individualmente
          const activeInventory = inventory.filter((item: any) => item.is_active);
          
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

        // Garantir que inventory tenha a propriedade quantity
        const inventoryWithQuantity = product.inventory?.map((item: any) => ({
          ...item,
          quantity: item.quantity ?? item.available_quantity ?? 0
        })) || [];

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
          salesThisMonth: product.sales_count || 0,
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
        .select('price, sale_price, status, sales_count, views_count, total_favorites_count')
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
      const totalSales = products.reduce((sum, p) => sum + (p.sales_count || 0), 0);
      const totalViews = products.reduce((sum, p) => sum + (p.views_count || 0), 0);
      const totalFavorites = products.reduce((sum, p) => sum + (p.total_favorites_count || 0), 0);
      const averagePrice = products.length > 0 
        ? products.reduce((sum, p) => sum + p.price, 0) / products.length 
        : 0;

      // Buscar total de adições ao carrinho
      const productIds = products
        .map((p: any) => p?.id)
        .filter((id: any): id is string => id !== undefined && id !== null);
      let totalCartAdditions = 0;
      
      if (productIds.length > 0) {
        try {
          const { data: analyticsData, error: analyticsError } = await supabase
            .from('analytics_events')
            .select('product_id, seller_id')
            .eq('event_type', 'cart_add')
            .in('product_id', productIds);

          if (analyticsError) {
            console.warn('⚠️ Erro ao buscar adições ao carrinho (analytics_events):', analyticsError);
          } else if (analyticsData) {
            // Filtrar apenas eventos onde o seller_id corresponde ao user.id do vendedor
            const filteredEvents = analyticsData.filter((event: any) => {
              return event.seller_id === user.id;
            });

            totalCartAdditions = filteredEvents.length;
          }
        } catch (error) {
          console.error('❌ Erro ao processar adições ao carrinho:', error);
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

  // Deletar produto (e suas imagens do bucket)
  const deleteProduct = useMutation({
    mutationFn: async (productId: string) => {
      // 1. Buscar imagens do produto antes de deletar
      const { data: images } = await supabase
        .from('product_images')
        .select('image')
        .eq('product_id', productId);
      
      // 2. Deletar imagens do bucket Storage
      if (images && images.length > 0) {
        for (const img of images) {
          if (img.image) {
            try {
              // Extrair path do Storage da URL
              const url = img.image;
              const bucketPath = url.split('/product-images/')[1];
              
              if (bucketPath) {
                await supabase.storage
                  .from('product-images')
                  .remove([bucketPath]);
              }
            } catch (err) {
              // Continuar mesmo se falhar - não bloquear a deleção do produto
            }
          }
        }
      }
      
      // 3. Deletar o produto (cascade vai deletar referências no banco)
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

  // Preparar dados para duplicação (não cria produto, apenas prepara dados)
  // Preparar produto para edição
  const prepareProductForEdit = useMutation({
    mutationFn: async ({ productId }: { productId: string }) => {
      console.warn('🚀 [prepareProductForEdit] INICIANDO - productId:', productId);
      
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
      console.warn('🔍 [prepareProductForEdit] sellerId:', sellerId);

      // Buscar produto original com todos os dados
      // IMPORTANTE: Filtrar por seller_id para garantir que o produto pertence ao vendedor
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
        .eq('seller_id', sellerId)
        .single();

      // Log detalhado ANTES de qualquer processamento
      console.warn('🔍 [prepareProductForEdit] Query executada, resultado RAW:', {
        hasData: !!originalProduct,
        hasError: !!fetchError,
        error: fetchError,
        productId: originalProduct?.id,
        productName: originalProduct?.name,
        hasQuality: !!originalProduct?.quality,
        qualityRaw: originalProduct?.quality,
        qualityType: typeof originalProduct?.quality,
        qualityIsArray: Array.isArray(originalProduct?.quality),
        qualityLength: Array.isArray(originalProduct?.quality) ? originalProduct.quality.length : 'N/A',
        qualityStringified: originalProduct?.quality ? JSON.stringify(originalProduct.quality, null, 2) : 'null',
        fullProductKeys: originalProduct ? Object.keys(originalProduct) : [],
        // Log completo do produto (sem stringify para ver estrutura real)
        fullProduct: originalProduct
      });

      if (fetchError) {
        console.error('❌ [prepareProductForEdit] Erro ao buscar produto:', fetchError);
        // Melhorar mensagem de erro
        if (fetchError.code === 'PGRST116') {
          throw new Error('Produto não encontrado ou você não tem permissão para editá-lo');
        }
        throw new Error(`Erro ao buscar produto: ${fetchError.message}`);
      }

      if (!originalProduct) {
        console.error('❌ [prepareProductForEdit] Produto não encontrado');
        throw new Error('Produto não encontrado ou você não tem permissão para editá-lo');
      }
      
      console.warn('✅ [prepareProductForEdit] Produto encontrado:', {
        id: originalProduct.id,
        name: originalProduct.name,
        hasQuality: !!originalProduct.quality,
        qualityType: typeof originalProduct.quality,
        qualityValue: originalProduct.quality
      });

      // ✅ CORREÇÃO CRÍTICA: Sempre buscar quality separadamente com queries individuais
      // O PostgREST pode ter problemas com relacionamentos muito aninhados + RLS
      console.warn('🔍 [prepareProductForEdit] ===== INICIANDO BUSCA DE QUALIDADE =====');
      console.warn('🔍 [prepareProductForEdit] productId:', productId);
      console.warn('🔍 [prepareProductForEdit] sellerId:', sellerId);
      console.warn('🔍 [prepareProductForEdit] user.id:', user?.id);
      
      // Verificar autenticação primeiro
      const { data: { session }, error: sessionError } = await supabase.auth.getSession();
      console.warn('🔍 [prepareProductForEdit] Sessão:', {
        hasSession: !!session,
        sessionError,
        userId: session?.user?.id,
        accessToken: session?.access_token ? 'presente' : 'ausente'
      });
      
      // 1. TESTE: Query mais simples possível - apenas product_quality sem relacionamentos
      console.warn('🔍 [prepareProductForEdit] TESTE 1: Query simples de product_quality...');
      const { data: qualitySimple, error: qualitySimpleError } = await supabase
        .from('product_quality')
        .select('id, product_id, fabric_id, grammage_weight, grammage_unit')
        .eq('product_id', productId);
      
      console.warn('🔍 [prepareProductForEdit] TESTE 1 Resultado:', {
        hasData: !!qualitySimple,
        dataLength: Array.isArray(qualitySimple) ? qualitySimple.length : 'N/A',
        error: qualitySimpleError,
        data: qualitySimple,
        errorCode: qualitySimpleError?.code,
        errorMessage: qualitySimpleError?.message,
        errorDetails: qualitySimpleError?.details,
        errorHint: qualitySimpleError?.hint
      });
      
      // 2. Se a query simples funcionou, buscar com relacionamentos
      let qualityData = null;
      if (qualitySimple && qualitySimple.length > 0) {
        const qualityId = qualitySimple[0].id;
        console.warn('🔍 [prepareProductForEdit] TESTE 1 SUCESSO! qualityId:', qualityId);
        
        // Buscar com relacionamentos
        console.warn('🔍 [prepareProductForEdit] TESTE 2: Query com relacionamentos...');
        const { data: qualityMain, error: qualityMainError } = await supabase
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
        
        console.warn('🔍 [prepareProductForEdit] TESTE 2 Resultado:', {
          hasData: !!qualityMain,
          error: qualityMainError,
          data: qualityMain
        });
        
        if (qualityMain) {
          // 3. Buscar finishing separadamente
          console.warn('🔍 [prepareProductForEdit] TESTE 3: Buscando finishing...');
          const { data: finishingData, error: finishingError } = await supabase
            .from('product_quality_finishing')
            .select('id, finishing_id')
            .eq('product_quality_id', qualityId);
          
          console.warn('🔍 [prepareProductForEdit] TESTE 3 Resultado (finishing):', {
            hasData: !!finishingData,
            dataLength: Array.isArray(finishingData) ? finishingData.length : 'N/A',
            error: finishingError,
            data: finishingData
          });
          
          // 4. Buscar performance separadamente
          console.warn('🔍 [prepareProductForEdit] TESTE 4: Buscando performance...');
          const { data: performanceData, error: performanceError } = await supabase
            .from('product_quality_performance')
            .select('id, performance_id')
            .eq('product_quality_id', qualityId);
          
          console.warn('🔍 [prepareProductForEdit] TESTE 4 Resultado (performance):', {
            hasData: !!performanceData,
            dataLength: Array.isArray(performanceData) ? performanceData.length : 'N/A',
            error: performanceError,
            data: performanceData
          });
          
          // 5. Buscar construction separadamente
          console.warn('🔍 [prepareProductForEdit] TESTE 5: Buscando construction...');
          const { data: constructionData, error: constructionError } = await supabase
            .from('product_quality_construction')
            .select('id, construction_id')
            .eq('product_quality_id', qualityId);
          
          console.warn('🔍 [prepareProductForEdit] TESTE 5 Resultado (construction):', {
            hasData: !!constructionData,
            dataLength: Array.isArray(constructionData) ? constructionData.length : 'N/A',
            error: constructionError,
            data: constructionData
          });
          
          // Montar objeto quality completo - MESMA LÓGICA DO DIAGNÓSTICO
          // O diagnóstico monta como objeto único, não array
          const qualityDataObject = {
            ...qualityMain,
            finishing: finishingData || [],
            performance: performanceData || [],
            construction: constructionData || []
          };
          
          // Converter para array para compatibilidade com código existente
          qualityData = [qualityDataObject];
          
          console.warn('✅ [prepareProductForEdit] Quality montado manualmente:', {
            qualityData,
            qualityDataObject,
            stringified: JSON.stringify(qualityData, null, 2)
          });
        } else {
          console.warn('⚠️ [prepareProductForEdit] TESTE 2 FALHOU - qualityMain é null');
          // Usar dados simples como fallback
          qualityData = qualitySimple;
        }
      } else {
        console.warn('❌ [prepareProductForEdit] TESTE 1 FALHOU - Nenhum dado retornado');
        console.warn('⚠️ [prepareProductForEdit] Tentando usar quality da query principal como fallback...');
        qualityData = originalProduct.quality;
      }
      
      // Atualizar originalProduct.quality com os dados buscados
      originalProduct.quality = qualityData;
      console.warn('🔍 [prepareProductForEdit] ===== FIM DA BUSCA DE QUALIDADE =====');
      
      // ✅ RESUMO FINAL: Verificar se conseguimos dados
      console.warn('📊 [prepareProductForEdit] ===== RESUMO FINAL =====');
      console.warn('📊 [prepareProductForEdit] qualityData:', {
        isNull: qualityData === null,
        isUndefined: qualityData === undefined,
        isArray: Array.isArray(qualityData),
        length: Array.isArray(qualityData) ? qualityData.length : 'N/A',
        hasData: !!qualityData && (Array.isArray(qualityData) ? qualityData.length > 0 : true),
        data: qualityData
      });
      
      if (qualityData && (Array.isArray(qualityData) ? qualityData.length > 0 : true)) {
        console.warn('✅ [prepareProductForEdit] SUCESSO: Dados de qualidade encontrados!');
        const q = Array.isArray(qualityData) ? qualityData[0] : qualityData;
        console.warn('✅ [prepareProductForEdit] Dados encontrados:', {
          fabric_id: q.fabric_id,
          finishing_count: Array.isArray(q.finishing) ? q.finishing.length : 0,
          performance_count: Array.isArray(q.performance) ? q.performance.length : 0,
          construction_count: Array.isArray(q.construction) ? q.construction.length : 0
        });
      } else {
        console.error('❌ [prepareProductForEdit] FALHA: Nenhum dado de qualidade retornado!');
        console.error('❌ [prepareProductForEdit] Isso significa que as queries não retornaram dados.');
        console.error('❌ [prepareProductForEdit] Verifique os logs acima para ver qual TESTE falhou.');
      }
      console.warn('📊 [prepareProductForEdit] ===== FIM DO RESUMO =====');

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
        
        // Cores
        // color_data pode vir como JSON string ou array
        selectedColors: (() => {
          const colorData = originalProduct.color_data;
          if (!colorData) return [];
          if (Array.isArray(colorData)) return colorData;
          if (typeof colorData === 'string') {
            try {
              return JSON.parse(colorData);
            } catch (e) {
              console.warn('Erro ao parsear color_data:', e);
              return [];
            }
          }
          return [];
        })(),
        colorImages: originalProduct.color_images || [],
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
      console.log('🔍 [prepareProductForEdit] Verificando qualidade do produto:', {
        hasQuality: !!qualityData,
        qualityType: typeof qualityData,
        isArray: Array.isArray(qualityData),
        qualityLength: Array.isArray(qualityData) ? qualityData.length : 0,
        quality: JSON.stringify(qualityData, null, 2),
        qualityValue: qualityData
      });

      // Verificar se quality existe e não é um array vazio
      const hasQualityData = qualityData && 
        (Array.isArray(qualityData) ? qualityData.length > 0 : true) &&
        qualityData !== null &&
        qualityData !== undefined;

      console.log('🔍 [prepareProductForEdit] hasQualityData:', hasQualityData);

      if (hasQualityData) {
        // Se quality não é array, converter para array
        const qualityArray = Array.isArray(qualityData) 
          ? qualityData 
          : [qualityData];
        
        console.log('🔍 [prepareProductForEdit] qualityArray:', qualityArray);
        
        if (qualityArray.length > 0) {
          const quality = qualityArray[0];
          console.log('✅ [prepareProductForEdit] Quality encontrado (OBJETO COMPLETO):', {
            quality,
            stringified: JSON.stringify(quality, null, 2),
            keys: Object.keys(quality),
            fabric_id: quality.fabric_id,
            hasFabricMatrix: !!quality.fabric_matrix,
            fabricMatrix: quality.fabric_matrix,
            hasFinishing: !!quality.finishing,
            finishing: quality.finishing,
            finishingType: typeof quality.finishing,
            finishingIsArray: Array.isArray(quality.finishing),
            hasPerformance: !!quality.performance,
            performance: quality.performance,
            hasConstruction: !!quality.construction,
            construction: quality.construction
          });
          
          // ✅ USAR MESMA LÓGICA DO DIAGNÓSTICO QUE FUNCIONA
          // Mapear fabric_id - pode estar diretamente ou dentro de fabric_matrix
          const fabricId = quality.fabric_id || quality.fabric_matrix?.id || null;
          console.log('🔍 [prepareProductForEdit] Fabric ID mapeado:', { 
            fabricId, 
            fabric_id: quality.fabric_id, 
            fabric_matrix: quality.fabric_matrix,
            allKeys: Object.keys(quality)
          });
          
          // Mapear grammage_weight e grammage_unit (não grammage_points)
          const grammageWeight = quality.grammage_weight ? convertToNumber(quality.grammage_weight) : null;
          const grammageUnit = quality.grammage_unit || null;
          console.log('🔍 [prepareProductForEdit] Grammage mapeado:', { grammageWeight, grammageUnit, grammage_weight: quality.grammage_weight, grammage_unit: quality.grammage_unit });
          
          // ✅ USAR MESMA LÓGICA DO DIAGNÓSTICO: .map((f: any) => f.finishing_id).filter((id: any) => id)
          let finishingIds: string[] = [];
          if (quality.finishing && Array.isArray(quality.finishing)) {
            console.log('🔍 [prepareProductForEdit] Finishing array completo:', JSON.stringify(quality.finishing, null, 2));
            finishingIds = quality.finishing
              .map((f: any) => f.finishing_id)
              .filter((id: any) => id);
          }
          console.log('✅ [prepareProductForEdit] Finishing IDs mapeados:', finishingIds);
          
          // ✅ USAR MESMA LÓGICA DO DIAGNÓSTICO
          let performanceIds: string[] = [];
          if (quality.performance && Array.isArray(quality.performance)) {
            console.log('🔍 [prepareProductForEdit] Performance array completo:', JSON.stringify(quality.performance, null, 2));
            performanceIds = quality.performance
              .map((p: any) => p.performance_id)
              .filter((id: any) => id);
          }
          console.log('✅ [prepareProductForEdit] Performance IDs mapeados:', performanceIds);
          
          // ✅ USAR MESMA LÓGICA DO DIAGNÓSTICO
          let constructionIds: string[] = [];
          if (quality.construction && Array.isArray(quality.construction)) {
            console.log('🔍 [prepareProductForEdit] Construction array completo:', JSON.stringify(quality.construction, null, 2));
            constructionIds = quality.construction
              .map((c: any) => c.construction_id)
              .filter((id: any) => id);
          }
          console.log('✅ [prepareProductForEdit] Construction IDs mapeados:', constructionIds);
          
          // ✅ CRIAR qualitySelection EXATAMENTE COMO NO DIAGNÓSTICO
          wizardData.qualitySelection = {
            fabricId: fabricId,
            finishingIds: finishingIds,
            performanceIds: performanceIds,
            constructionIds: constructionIds,
            grammageWeight: grammageWeight || undefined,
            grammageUnit: grammageUnit as 'GSM' | 'OZ' | undefined,
          };
          
          console.log('✅ [prepareProductForEdit] qualitySelection criado (MESMA LÓGICA DO DIAGNÓSTICO):', wizardData.qualitySelection);
          console.log('✅ [prepareProductForEdit] qualitySelection stringified:', JSON.stringify(wizardData.qualitySelection, null, 2));
          
          // Manter campos individuais para compatibilidade
          wizardData.qualityLevel = quality.quality_levels?.name || null;
          wizardData.fabricId = fabricId;
          wizardData.finishingIds = finishingIds;
          wizardData.performanceIds = performanceIds;
          wizardData.constructionIds = constructionIds;
          wizardData.grammage = grammageWeight; // Para compatibilidade
        } else {
          console.log('⚠️ [prepareProductForEdit] qualityArray está vazio');
        }
      } else {
        console.log('⚠️ [prepareProductForEdit] Nenhuma qualidade encontrada, inicializando vazio');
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

        // Extrair tamanhos únicos do inventory se size_data estiver vazio
        if ((!wizardData.selectedSizes || wizardData.selectedSizes.length === 0) && originalProduct.inventory.length > 0) {
          const uniqueSizes = [...new Set(originalProduct.inventory
            .map((inv: any) => inv.size_name)
            .filter((size: any) => size && size.trim() !== '')
          )];
          if (uniqueSizes.length > 0) {
            wizardData.selectedSizes = uniqueSizes;
          }
        }

        // Extrair cores únicas do inventory se color_data estiver vazio
        // IMPORTANTE: Usar IDs das cores, não os nomes
        if ((!wizardData.selectedColors || wizardData.selectedColors.length === 0) && originalProduct.inventory.length > 0) {
          const uniqueColors = [...new Set(originalProduct.inventory
            .map((inv: any) => inv.standard_color_id || inv.seller_custom_color_id)
            .filter((color: any) => color && (typeof color === 'string' ? color.trim() !== '' : true))
          )];
          if (uniqueColors.length > 0) {
            wizardData.selectedColors = uniqueColors;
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
      console.log('💾 [prepareProductForEdit] Salvando wizardData no localStorage:', {
        hasQualitySelection: !!wizardData.qualitySelection,
        qualitySelection: wizardData.qualitySelection,
        qualitySelectionStringified: JSON.stringify(wizardData.qualitySelection, null, 2),
        fabricId: wizardData.fabricId,
        finishingIds: wizardData.finishingIds,
        performanceIds: wizardData.performanceIds,
        constructionIds: wizardData.constructionIds
      });
      
      const dataToSave = JSON.stringify(wizardData);
      localStorage.setItem('product_edit_data', dataToSave);
      
      // Verificar se foi salvo corretamente
      const savedData = localStorage.getItem('product_edit_data');
      if (savedData) {
        const parsed = JSON.parse(savedData);
        console.log('✅ [prepareProductForEdit] Dados salvos no localStorage com sucesso');
        console.log('✅ [prepareProductForEdit] Verificação - Dados recuperados do localStorage:', {
          hasQualitySelection: !!parsed.qualitySelection,
          qualitySelection: parsed.qualitySelection,
          qualitySelectionStringified: JSON.stringify(parsed.qualitySelection, null, 2),
          fabricId: parsed.fabricId,
          finishingIds: parsed.finishingIds,
          performanceIds: parsed.performanceIds,
          constructionIds: parsed.constructionIds
        });
      } else {
        console.error('❌ [prepareProductForEdit] ERRO: Dados não foram salvos no localStorage!');
      }
      
      return { success: true };
    },
  });

  const prepareProductDuplication = useMutation({
    mutationFn: async ({ 
      productId, 
      newName, 
      copyImages 
    }: { 
      productId: string; 
      newName: string; 
      copyImages: boolean;
    }) => {
      if (!user) {
        throw new Error('Usuário não autenticado');
      }

      // Buscar produto original com todos os dados
      // IMPORTANTE: Especificar explicitamente a foreign key para product_exclusivity usando !product_id
      const { data: originalProduct, error: fetchError } = await supabase
        .from('products')
        .select(`
          *,
          images:product_images(*),
          inventory:product_inventory(*),
          category:category_id(id, name),
          subcategory:subcategory_id(id, name),
          quality:product_quality(
            *,
            quality_levels:quality_level_id(*),
            fabric:fabric_id(*),
            finishing:product_quality_finishing(*),
            performance:product_quality_performance(*),
            construction:product_quality_construction(*)
          )
        `)
        .eq('id', productId)
        .single();

      if (fetchError || !originalProduct) {
        throw new Error('Produto não encontrado');
      }

      // Função auxiliar para converter strings numéricas do Supabase para números
      const convertToNumber = (value: any): number | null => {
        if (value == null || value === '') return null;
        const num = typeof value === 'string' ? parseFloat(value) : Number(value);
        return isNaN(num) ? null : num;
      };

      // Preparar dados para o wizard (formato WizardData)
      const wizardData: any = {
        // Informações básicas
        name: newName,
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
        selectedSizes: originalProduct.size_data || [],
        sizeTableId: originalProduct.size_chart_id,
        subcategorySizeTableId: originalProduct.subcategory_size_chart_id,
        
        // Cores
        selectedColors: originalProduct.color_data || [],
        colorImages: originalProduct.color_images || [],
        colorVariants: originalProduct.color_variants || [],
        
        // Envio - Converter strings numéricas do Supabase para números
        weight: convertToNumber(originalProduct.weight),
        packageLength: convertToNumber(originalProduct.package_length),
        packageWidth: convertToNumber(originalProduct.package_width),
        packageHeight: convertToNumber(originalProduct.package_height),
        packageType: originalProduct.package_type,
        fragility: originalProduct.fragility,
        shippingInstructions: originalProduct.shipping_instructions,
        
        // Qualidade
        qualityLevel: null,
        fabricId: null,
        finishingIds: [],
        performanceIds: [],
        constructionIds: [],
        grammage: null,
        
        // Estoque (inventory será mapeado depois)
        inventory: [],
        
        // Status
        status: 'DRAFT',
        
        // Imagens (se copyImages = true, serão copiadas depois)
        copyImages: copyImages,
        originalImages: copyImages ? (originalProduct.images || []) : [],
      };

      // Mapear qualidade se existir
      if (originalProduct.quality && Array.isArray(originalProduct.quality) && originalProduct.quality.length > 0) {
        const quality = originalProduct.quality[0];
        wizardData.qualityLevel = quality.quality_levels?.name || null;
        wizardData.fabricId = quality.fabric_id || null;
        wizardData.grammage = quality.grammage_points || null;
        
        // Mapear finishing, performance, construction
        if (quality.finishing && Array.isArray(quality.finishing)) {
          wizardData.finishingIds = quality.finishing
            .map((f: any) => f.finishing_id || f.finishing?.id)
            .filter((id: any) => id);
        }
        
        if (quality.performance && Array.isArray(quality.performance)) {
          wizardData.performanceIds = quality.performance
            .map((p: any) => p.performance_id || p.performance?.id)
            .filter((id: any) => id);
        }
        
        if (quality.construction && Array.isArray(quality.construction)) {
          wizardData.constructionIds = quality.construction
            .map((c: any) => c.construction_id || c.construction?.id)
            .filter((id: any) => id);
        }
      }

      // Mapear inventory para o formato do wizard
      if (originalProduct.inventory && Array.isArray(originalProduct.inventory) && originalProduct.inventory.length > 0) {
        wizardData.inventory = originalProduct.inventory.map((inv: any) => ({
          sizeTableId: inv.size_table_id,
          subcategorySizeTableId: inv.subcategory_size_table_id,
          sizeName: inv.size_name,
          standardColorId: inv.standard_color_id,
          sellerCustomColorId: inv.seller_custom_color_id,
          colorName: inv.color_name,
          quantity: 0, // Resetar quantidade
          isActive: inv.is_active,
        }));
      }

      // Salvar dados no localStorage para o wizard carregar
      localStorage.setItem('product_duplication_data', JSON.stringify(wizardData));
      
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
