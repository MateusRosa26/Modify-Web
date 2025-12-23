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
            available_quantity,
            is_active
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

      // Buscar contagem de adições ao carrinho por produto
      // IMPORTANTE: Buscar TODOS os eventos de cart_add dos produtos do vendedor
      // O seller_id em analytics_events é o user.id do VENDEDOR do produto (não do cliente que adicionou)
      // Quando qualquer cliente adiciona um produto ao carrinho, o evento é registrado com o seller_id do vendedor
      const productIds = data.map((p: any) => p.id);
      let cartAdditionsCount: Record<string, number> = {};
      
      if (productIds.length > 0) {
        try {
          // Buscar eventos de cart_add dos produtos do vendedor
          // Não filtrar por seller_id do evento, apenas pelos product_ids
          // O seller_id no analytics_events já é o user.id do vendedor do produto
          const { data: analyticsData, error: analyticsError } = await supabase
            .from('analytics_events')
            .select('product_id, seller_id')
            .eq('event_type', 'cart_add')
            .in('product_id', productIds);

          if (analyticsError) {
            console.warn('⚠️ Erro ao buscar adições ao carrinho (analytics_events):', analyticsError);
          } else if (analyticsData) {
            // Filtrar apenas eventos onde o seller_id corresponde ao user.id do vendedor
            // (garantir que estamos contando apenas eventos dos produtos deste vendedor)
            const filteredEvents = analyticsData.filter((event: any) => {
              // Verificar se o seller_id do evento corresponde ao user.id do vendedor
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
            // Se não há dados em analytics_events, pode ser que o sistema de tracking não esteja coletando
            if (__DEV__) {
              console.warn('⚠️ Nenhum evento de cart_add encontrado em analytics_events. O sistema de analytics pode não estar coletando dados quando produtos são adicionados ao carrinho.');
            }
          }
        } catch (error) {
          console.error('❌ Erro ao processar adições ao carrinho:', error);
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
          viewsThisMonth: product.views_count || 0,
          cartAdditionsThisMonth: cartAdditionsCount[product.id] || 0,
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
        .select('price, sale_price, status, sales_count, views_count')
        .eq('seller_id', sellerId);

      if (!products) return {
        totalProducts: 0,
        activeProducts: 0,
        productsWithDiscount: 0,
        totalSales: 0,
        totalViews: 0,
        averagePrice: 0
      };

      const totalProducts = products.length;
      const activeProducts = products.filter(p => p.status === 'ACTIVE').length;
      const productsWithDiscount = products.filter(p => p.sale_price && p.sale_price < p.price).length;
      const totalSales = products.reduce((sum, p) => sum + (p.sales_count || 0), 0);
      const totalViews = products.reduce((sum, p) => sum + (p.views_count || 0), 0);
      const averagePrice = products.length > 0 
        ? products.reduce((sum, p) => sum + p.price, 0) / products.length 
        : 0;

      return {
        totalProducts,
        activeProducts,
        productsWithDiscount,
        totalSales,
        totalViews,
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
    isToggling: toggleProductStatus.isPending,
    isDeleting: deleteProduct.isPending
  };
}
