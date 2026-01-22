// Funções para buscar e processar dados de catálogo

import { supabase } from '@lib/supabase';
import type { SellerAnalyticsPro } from '@hooks/analytics/use-seller-analytics-pro';
import type { CatalogData } from '../../types/insights';

/**
 * Busca dados de catálogo necessários para insights
 * OTIMIZAÇÃO: Executar queries em paralelo para melhor performance
 */
export async function getCatalogData(
  analytics: SellerAnalyticsPro
): Promise<CatalogData | null> {
  try {
    // Verificar se há produtos antes de fazer a query de inventory
    const productIds = analytics.all_products?.map(p => p.product_id).filter(Boolean) || [];
    
    // Verificar se estamos usando dados mockados (IDs começam com "mock-")
    const isUsingMockData = productIds.length > 0 && productIds.some(id => id.startsWith('mock-'));
    
    if (isUsingMockData) {
      // Retornar dados mockados para catálogo
      const totalProducts = analytics.all_products?.length || 0;
      // Simular alguns produtos sem qualidade (20-30% dos produtos)
      const productsWithoutQuality = Math.round(totalProducts * 0.25);
      // Simular que o vendedor tem guia de medidas personalizado
      const hasCustomSizeGuide = true;
      // Todos os produtos são de moda feminina fitness
      const hasClothingProducts = true;
      // Simular alguns produtos com estoque baixo e alta visualização
      const lowStockHighViews = analytics.all_products
        ?.filter(p => p.views >= 1000)
        .slice(0, 3)
        .map(p => ({
          product_id: p.product_id,
          name: p.name,
          views: p.views,
          stock: Math.floor(Math.random() * 3) + 1, // Entre 1 e 3 unidades
        })) || [];
      
      return {
        totalProducts,
        productsWithoutQuality,
        hasCustomSizeGuide,
        hasClothingProducts,
        lowStockHighViews,
      };
    }
    
    // Buscar seller_profile_id
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return null;
    
    const { data: sellerProfile } = await supabase
      .from('seller_profiles')
      .select('id')
      .eq('user_id', user.id)
      .single();
    
    if (!sellerProfile) return null;
    
    const sellerProfileId = sellerProfile.id;
    
    // OPTIMIZAÇÃO: Executar queries em paralelo
    const [
      productsResult,
      customSizeTablesResult,
      customSubcategoryTablesResult,
      inventoryResult
    ] = await Promise.all([
      // 1. Buscar produtos ativos com qualidade, categorias e exclusividade
      supabase
        .from('products')
        .select(`
          id, 
          category_id,
          exclusivity_type,
          categories:category_id(id, name),
          quality:product_quality(
            id,
            fabric_matrix:fabric_id(
              id,
              name
            )
          )
        `)
        .eq('seller_id', sellerProfileId)
        .eq('status', 'ACTIVE'),
      
      // 2. Verificar guia de medidas personalizado (category)
      supabase
        .from('category_size_tables')
        .select('id')
        .eq('created_by', sellerProfileId)
        .limit(1),
      
      // 3. Verificar guia de medidas personalizado (subcategory)
      supabase
        .from('subcategory_size_tables')
        .select('id')
        .eq('created_by', sellerProfileId)
        .limit(1),
      
      // 4. Buscar estoque de produtos ativos (para insight de estoque baixo)
      // Proteção: se não houver produtos, retornar promise resolvida com array vazio
      productIds.length > 0
        ? supabase
            .from('product_inventory')
            .select('product_id, available_quantity, quantity')
            .in('product_id', productIds)
            .eq('is_active', true)
            .gt('quantity', 0)
        : Promise.resolve({ data: [], error: null } as { data: any[]; error: null })
    ]);
    
    const products = productsResult.data || [];
    const totalProducts = products.length;
    
    // 1. Verificar produtos sem Sistema de Qualidade
    // Produto sem selo = quality === null OU quality.fabric_matrix === null
    const productsWithoutQuality = products.filter(p => {
      if (!p.quality) return true;
      // quality pode ser um objeto ou array (dependendo do relacionamento)
      const quality = Array.isArray(p.quality) ? p.quality[0] : p.quality;
      // Verificar se tem fabric_matrix (tecido selecionado)
      return !quality?.fabric_matrix;
    }).length;
    
    // 2. Verificar se vendedor criou guia de medidas personalizado
    const hasCustomSizeGuide = 
      (customSizeTablesResult.data?.length || 0) > 0 || 
      (customSubcategoryTablesResult.data?.length || 0) > 0;
    
    // 3. Verificar categorias (excluir "Bolsas e Acessórios" e "Calçados")
    // OPTIMIZAÇÃO: Normalizar nomes para comparação case-insensitive
    const categoriesToExclude = [
      'bolsas e acessórios', 'bolsas e acessorios',
      'calçados', 'calcados'
    ];
    
    const hasClothingProducts = products.some(p => {
      // categories pode ser um objeto ou array (dependendo do relacionamento)
      const category = Array.isArray(p.categories) 
        ? p.categories[0] 
        : p.categories;
      const categoryName = (category?.name || '').toLowerCase().trim();
      
      return !categoriesToExclude.some(excluded => 
        categoryName.includes(excluded.toLowerCase())
      );
    });
    
    // 4. Calcular top 20% mais visualizados
    // Filtrar produtos com pelo menos 5 visualizações
    const productsWithMinViews = analytics.all_products.filter(p => p.views >= 5);
    
    let lowStockHighViews: Array<{
      product_id: string;
      name: string;
      views: number;
      stock: number;
    }> = [];
    
    if (productsWithMinViews.length > 0) {
      // Ordenar por visualizações (maior para menor)
      const sortedProducts = [...productsWithMinViews]
        .sort((a, b) => b.views - a.views);
      
      // Calcular quantos produtos estão no top 20%
      // Mínimo de 1 produto, mesmo que seja 100% se houver apenas 1 produto
      const top20PercentCount = Math.max(1, Math.ceil(sortedProducts.length * 0.2));
      
      // Pegar os produtos do top 20%
      const top20PercentProducts = sortedProducts.slice(0, top20PercentCount);
      
      // Valor mínimo de visualizações para estar no top 20%
      const minViewsForTop20 = top20PercentProducts[top20PercentProducts.length - 1]?.views || 0;
      
      // 5. Verificar produtos com estoque baixo + alta visualização
      // Criar mapa de produtos para verificar exclusividade
      const productsMap = new Map(
        (productsResult.data || []).map(p => [p.id, p])
      );
      
      const inventoryMap = new Map(
        (inventoryResult.data || []).map(item => [
          item.product_id,
          { available: item.available_quantity || 0, total: item.quantity || 0 }
        ])
      );
      
      lowStockHighViews = sortedProducts
        .filter(p => {
          // EXCLUIR produtos "peça única" - eles sempre terão estoque baixo por design
          const product = productsMap.get(p.product_id);
          const isUniquePiece = product?.exclusivity_type === 'unique_piece';
          
          if (isUniquePiece) {
            return false; // Não incluir produtos peça única
          }
          
          const inventory = inventoryMap.get(p.product_id);
          const hasLowStock = inventory && inventory.available <= 3;
          // Verificar se está no top 20% (tem visualizações >= mínimo do top 20%)
          const isTop20Percent = p.views >= minViewsForTop20 && minViewsForTop20 > 0;
          return hasLowStock && isTop20Percent;
        })
        .slice(0, 5) // Limitar a 5 produtos para não sobrecarregar
        .map(p => ({
          product_id: p.product_id,
          name: p.name,
          views: p.views,
          stock: inventoryMap.get(p.product_id)?.available || 0,
        }));
    }
    
    return {
      totalProducts,
      productsWithoutQuality,
      hasCustomSizeGuide,
      hasClothingProducts,
      lowStockHighViews,
    };
    
  } catch (error) {
    console.error('Erro ao buscar dados de catálogo:', error);
    return null; // Retornar null em caso de erro (não quebrar geração de insights)
  }
}
