// =====================================================
// HOOK: useStockManagement
// Gestão de estoque para vendedores
// =====================================================

import { useState, useEffect, useCallback } from 'react';
import { supabase } from '../../lib/supabase';

interface ProductInventoryItem {
  id: string;
  productId: string;
  productName: string;
  productSku?: string | null;
  categoryName: string;
  subcategoryName: string;
  productStatus: string; // Status do produto (ACTIVE, DISCONTINUED, SOLD_OUT, DRAFT, ARCHIVED)
  sizeId: string | null;
  colorId: string | null;
  sizeName: string;
  colorName: string;
  quantity: number;
  reservedQuantity: number;
  availableQuantity: number;
  isActive: boolean;
  lastUpdated: string;
  sku?: string | null;
}

interface StockData {
  productId: string;
  sizeId?: string;
  colorId?: string;
  quantity: number;
  reason?: string;
  inventoryId?: string; // ID direto do item de inventory para atualização precisa
}

interface StockUpdate {
  id: string;
  quantity: number;
  reason?: string;
}

interface StockReport {
  totalProducts: number;
  activeProducts: number;
  totalStock: number;
  stockValue: number;
  availableStock: number;
  reservedStock: number;
  lowStockItems: number;
  outOfStockItems: number;
  lastUpdated: string;
}

interface UseStockManagementReturn {
  // Estado do estoque
  inventory: ProductInventoryItem[];
  isLoading: boolean;
  error: string | null;
  
  // Operações de estoque
  addStock: (stockData: StockData) => Promise<void>;
  updateStock: (stockData: StockData) => Promise<void>;
  removeStock: (stockData: StockData) => Promise<void>;
  
  // Operações em lote
  bulkUpdateStock: (updates: StockUpdate[]) => Promise<void>;
  importStock: (csvData: string) => Promise<void>;
  exportStock: () => Promise<string>;

  // SKU
  updateSku: (inventoryId: string, newSku: string) => Promise<void>;
  
  // Relatórios
  getStockReport: () => Promise<StockReport>;
  getLowStockItems: () => Promise<ProductInventoryItem[]>;
  
  // Atualizações
  refreshInventory: () => Promise<void>;
  syncWithSales: () => Promise<void>;
}

export function useStockManagement(sellerId?: string): UseStockManagementReturn {
  const [inventory, setInventory] = useState<ProductInventoryItem[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Carregar estoque do vendedor
  const loadInventory = useCallback(async () => {
    setIsLoading(true);
    setError(null);

    try {
      console.log('🔍 [STOCK] Carregando estoque para sellerId:', sellerId);
      
      // Se sellerId não foi fornecido, retornar array vazio (segurança)
      if (!sellerId) {
        console.warn('⚠️ [STOCK] sellerId não fornecido, retornando estoque vazio');
        setInventory([]);
        setIsLoading(false);
        return;
      }
      
      // Buscar apenas produtos do vendedor específico primeiro
      const { data: sellerProducts, error: productsError } = await supabase
        .from('products')
        .select('id, seller_id')
        .eq('seller_id', sellerId);
      
      if (productsError) {
        console.error('❌ [STOCK] Erro ao buscar produtos do vendedor:', productsError);
        throw productsError;
      }
      
      const productIds = sellerProducts?.map(p => p.id) || [];
      console.log(`✅ [STOCK] Encontrados ${productIds.length} produtos do vendedor ${sellerId}`);
      
      // Se não há produtos do vendedor, retornar array vazio
      if (productIds.length === 0) {
        console.log('ℹ️ [STOCK] Nenhum produto encontrado para o vendedor, retornando estoque vazio');
        setInventory([]);
        setIsLoading(false);
        return;
      }
      
      // Query para buscar inventory - APENAS produtos do vendedor
      const { data: inventoryData, error: fetchError } = await supabase
        .from('product_inventory')
        .select(`
          id,
          product_id,
          size_table_id,
          subcategory_size_table_id,
          size_name,
          standard_color_id,
          seller_custom_color_id,
          color_name,
          quantity,
          reserved_quantity,
          available_quantity,
          is_active,
          sku,
          updated_at
        `)
        .eq('is_active', true)
        .in('product_id', productIds); // FILTRAR APENAS PRODUTOS DO VENDEDOR

      if (fetchError) {
        console.error('❌ [STOCK] Erro ao buscar inventory:', fetchError);
        throw fetchError;
      }

      console.log(`✅ [STOCK] Encontrados ${inventoryData?.length || 0} itens de inventory`);

      // Buscar nomes dos produtos, categorias e status separadamente
      const inventoryProductIds = [...new Set(inventoryData?.map(item => item.product_id) || [])];
      
      if (inventoryProductIds.length === 0) {
        setInventory([]);
        setIsLoading(false);
        return;
      }
      
      // Buscar produtos - garantir que pertencem ao vendedor
      const { data: productsData, error: productsQueryError } = await supabase
        .from('products')
        .select('id, name, sku, status, seller_id, category:category_id(id, name), subcategory:subcategory_id(id, name)')
        .in('id', inventoryProductIds)
        .eq('seller_id', sellerId); // FILTRO DUPLO DE SEGURANÇA
      
      if (productsQueryError) {
        console.error('❌ [STOCK] Erro ao buscar produtos:', productsQueryError);
        throw productsQueryError;
      }
      
      console.log(`✅ [STOCK] Encontrados ${productsData?.length || 0} produtos válidos do vendedor`);
      
      // Filtrar inventoryData para incluir apenas produtos válidos retornados
      const validProductIds = new Set(productsData?.map((p: any) => p.id) || []);
      const filteredInventoryData = inventoryData?.filter((item: any) => {
        const isValid = validProductIds.has(item.product_id);
        if (!isValid) {
          console.warn(`⚠️ [STOCK] Removendo item de inventory com product_id ${item.product_id} que não pertence ao vendedor`);
        }
        return isValid;
      }) || [];
      
      console.log(`✅ [STOCK] Inventory filtrado: ${filteredInventoryData.length} itens válidos`);

      // Criar mapas de produtos, categorias, subcategorias e status para lookup rápido
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const productsMap = new Map(productsData?.map((p: any) => [p.id, { name: p.name as string, sku: (p.sku as string | null) ?? null }]) || []);
      const categoriesMap = new Map(
        productsData?.map(p => [
          p.id,
          ((p as any).category?.name) || 'Sem categoria'
        ]) || []
      );
      const subcategoriesMap = new Map(
        productsData?.map(p => [
          p.id,
          ((p as any).subcategory?.name) || ''
        ]) || []
      );
      const statusMap = new Map(
        productsData?.map(p => [p.id, p.status || 'DRAFT']) || []
      );

      // Os dados já vêm com size_name e color_name diretamente da tabela
      // Não precisamos buscar relacionamentos, pois esses campos são armazenados diretamente
      // Usar filteredInventoryData que já foi filtrado por seller_id
      const mappedInventory: ProductInventoryItem[] = filteredInventoryData?.map((item: any) => ({
        id: item.id,
        productId: item.product_id,
        productName: productsMap.get(item.product_id)?.name ?? 'Produto',
        productSku: productsMap.get(item.product_id)?.sku ?? null,
        categoryName: categoriesMap.get(item.product_id) || 'Sem categoria',
        subcategoryName: subcategoriesMap.get(item.product_id) || '',
        productStatus: statusMap.get(item.product_id) || 'DRAFT',
        sizeId: item.size_table_id || item.subcategory_size_table_id || null,
        colorId: item.standard_color_id || item.seller_custom_color_id || null,
        sizeName: item.size_name || 'N/A',
        colorName: item.color_name || 'N/A',
        quantity: item.quantity || 0,
        reservedQuantity: item.reserved_quantity || 0,
        availableQuantity: item.available_quantity || item.quantity || 0,
        isActive: item.is_active !== false,
        lastUpdated: item.updated_at || new Date().toISOString(),
        sku: item.sku ?? null
      })) || [];

      // VERIFICAÇÃO FINAL DE SEGURANÇA: garantir que todos os produtos pertencem ao vendedor
      let finalInventory = mappedInventory;
      
      if (sellerId && mappedInventory.length > 0) {
        const productIdsInInventory = [...new Set(mappedInventory.map(item => item.productId))];
        console.log(`🔍 [STOCK] Verificando ${productIdsInInventory.length} produtos únicos no inventory final`);
        
        const { data: finalProductsCheck, error: checkError } = await supabase
          .from('products')
          .select('id, seller_id')
          .in('id', productIdsInInventory)
          .eq('seller_id', sellerId);
        
        if (checkError) {
          console.error('❌ [STOCK] Erro na verificação final:', checkError);
        } else {
          const validProductIdsFinal = new Set(finalProductsCheck?.map((p: any) => p.id) || []);
          const invalidProducts = productIdsInInventory.filter(id => !validProductIdsFinal.has(id));
          
          if (invalidProducts.length > 0) {
            console.error(`❌ [STOCK] PROBLEMA DETECTADO: ${invalidProducts.length} produtos não pertencem ao vendedor ${sellerId}:`, invalidProducts);
            // Remover produtos inválidos
            finalInventory = mappedInventory.filter(item => validProductIdsFinal.has(item.productId));
            console.log(`✅ [STOCK] Inventory corrigido: removidos ${mappedInventory.length - finalInventory.length} itens inválidos`);
          } else {
            console.log(`✅ [STOCK] Verificação final OK: todos os ${productIdsInInventory.length} produtos pertencem ao vendedor`);
          }
        }
      }
      
      // Ordenar por categoria, depois nome do produto, tamanho e cor para manter ordem consistente
      finalInventory.sort((a, b) => {
        // Primeiro ordenar por categoria (agrupar produtos da mesma categoria)
        const categoryCompare = a.categoryName.localeCompare(b.categoryName, 'pt-BR', { sensitivity: 'base' });
        if (categoryCompare !== 0) return categoryCompare;
        
        // Se for a mesma categoria, ordenar por nome do produto
        const nameCompare = a.productName.localeCompare(b.productName, 'pt-BR', { sensitivity: 'base' });
        if (nameCompare !== 0) return nameCompare;
        
        // Se for o mesmo produto, ordenar por tamanho
        const sizeCompare = a.sizeName.localeCompare(b.sizeName, 'pt-BR', { sensitivity: 'base' });
        if (sizeCompare !== 0) return sizeCompare;
        
        // Se for o mesmo tamanho, ordenar por cor
        return a.colorName.localeCompare(b.colorName, 'pt-BR', { sensitivity: 'base' });
      });

      console.log(`✅ [STOCK] Inventory final definido: ${finalInventory.length} itens`);
      setInventory(finalInventory);

    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erro ao carregar estoque');
    } finally {
      setIsLoading(false);
    }
  }, [sellerId]);

  // Adicionar estoque
  const addStock = useCallback(async (stockData: StockData) => {
    try {
      // Fetch current quantity first
      const { data: currentItem, error: fetchError } = await supabase
        .from('product_inventory')
        .select('quantity')
        .eq('product_id', stockData.productId)
        .or(`size_table_id.eq.${stockData.sizeId},subcategory_size_table_id.eq.${stockData.sizeId}`)
        .or(`standard_color_id.eq.${stockData.colorId},seller_custom_color_id.eq.${stockData.colorId}`)
        .single();

      if (fetchError) throw fetchError;

      const { error: addError } = await supabase
        .from('product_inventory')
        .update({ 
          quantity: (currentItem?.quantity || 0) + stockData.quantity,
          updated_at: new Date().toISOString()
        })
        .eq('product_id', stockData.productId)
        .or(`size_table_id.eq.${stockData.sizeId},subcategory_size_table_id.eq.${stockData.sizeId}`)
        .or(`standard_color_id.eq.${stockData.colorId},seller_custom_color_id.eq.${stockData.colorId}`);

      if (addError) throw addError;

      // Registrar transação
      await supabase
        .from('inventory_transactions')
        .insert({
          product_id: stockData.productId,
          transaction_type: 'restock',
          quantity_change: stockData.quantity,
          previous_quantity: 0, // Será calculado automaticamente
          new_quantity: stockData.quantity,
          reason: stockData.reason || 'Estoque adicionado pelo vendedor'
        });

      await loadInventory();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erro ao adicionar estoque');
    }
  }, [loadInventory]);

  // Atualizar estoque
  const updateStock = useCallback(async (stockData: StockData) => {
    try {
      // Se temos inventoryId, usar diretamente (mais preciso)
      if (stockData.inventoryId) {
        // Buscar quantidade anterior para registrar na transação
        const { data: currentItem } = await supabase
          .from('product_inventory')
          .select('quantity')
          .eq('id', stockData.inventoryId)
          .single();

        const previousQuantity = currentItem?.quantity || 0;

        const { error: updateError } = await supabase
          .from('product_inventory')
          .update({ 
            quantity: stockData.quantity,
            updated_at: new Date().toISOString()
          })
          .eq('id', stockData.inventoryId);

        if (updateError) throw updateError;

        // Registrar transação (opcional - pode falhar se a tabela não existir)
        try {
          await supabase
            .from('inventory_transactions')
            .insert({
              inventory_id: stockData.inventoryId,
              product_id: stockData.productId,
              transaction_type: 'adjustment',
              quantity_change: stockData.quantity - previousQuantity,
              previous_quantity: previousQuantity,
              new_quantity: stockData.quantity,
              reason: stockData.reason || 'Estoque atualizado pelo vendedor'
            });
        } catch (transactionError) {
          // Se falhar ao registrar transação, apenas logar (não é crítico)
          console.warn('Erro ao registrar transação de inventory:', transactionError);
        }

        await loadInventory();
        return;
      }

      // Fallback: tentar atualizar por product_id + size + color (menos preciso)
      let query = supabase
        .from('product_inventory')
        .update({ 
          quantity: stockData.quantity,
          updated_at: new Date().toISOString()
        })
        .eq('product_id', stockData.productId);

      // Adicionar filtros de tamanho se disponível
      if (stockData.sizeId) {
        query = query.or(`size_table_id.eq.${stockData.sizeId},subcategory_size_table_id.eq.${stockData.sizeId}`);
      }

      // Adicionar filtros de cor se disponível
      if (stockData.colorId) {
        query = query.or(`standard_color_id.eq.${stockData.colorId},seller_custom_color_id.eq.${stockData.colorId}`);
      }

      const { error: updateError } = await query;

      if (updateError) throw updateError;

      // Registrar transação
      await supabase
        .from('inventory_transactions')
        .insert({
          product_id: stockData.productId,
          transaction_type: 'adjustment',
          quantity_change: stockData.quantity,
          previous_quantity: 0,
          new_quantity: stockData.quantity,
          reason: stockData.reason || 'Estoque atualizado pelo vendedor'
        });

      await loadInventory();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erro ao atualizar estoque');
      throw err;
    }
  }, [loadInventory]);

  // Remover estoque
  const removeStock = useCallback(async (stockData: StockData) => {
    try {
      // Fetch current quantity first
      const { data: currentItem, error: fetchError } = await supabase
        .from('product_inventory')
        .select('quantity')
        .eq('product_id', stockData.productId)
        .or(`size_table_id.eq.${stockData.sizeId},subcategory_size_table_id.eq.${stockData.sizeId}`)
        .or(`standard_color_id.eq.${stockData.colorId},seller_custom_color_id.eq.${stockData.colorId}`)
        .single();

      if (fetchError) throw fetchError;

      const { error: removeError } = await supabase
        .from('product_inventory')
        .update({ 
          quantity: Math.max(0, (currentItem?.quantity || 0) - stockData.quantity),
          updated_at: new Date().toISOString()
        })
        .eq('product_id', stockData.productId)
        .or(`size_table_id.eq.${stockData.sizeId},subcategory_size_table_id.eq.${stockData.sizeId}`)
        .or(`standard_color_id.eq.${stockData.colorId},seller_custom_color_id.eq.${stockData.colorId}`);

      if (removeError) throw removeError;

      // Registrar transação
      await supabase
        .from('inventory_transactions')
        .insert({
          product_id: stockData.productId,
          transaction_type: 'adjustment',
          quantity_change: -stockData.quantity,
          previous_quantity: 0, // Será calculado automaticamente
          new_quantity: -stockData.quantity,
          reason: stockData.reason || 'Estoque removido pelo vendedor'
        });

      await loadInventory();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erro ao remover estoque');
    }
  }, [loadInventory]);

  // Atualização em lote
  const bulkUpdateStock = useCallback(async (updates: StockUpdate[]) => {
    try {
      const updatePromises = updates.map(update => 
        supabase
          .from('product_inventory')
          .update({ 
            quantity: update.quantity,
            updated_at: new Date().toISOString()
          })
          .eq('id', update.id)
      );

      await Promise.all(updatePromises);

      // Registrar transações em lote
      const transactionPromises = updates.map(update =>
        supabase
          .from('inventory_transactions')
          .insert({
            inventory_id: update.id,
            transaction_type: 'adjustment',
            quantity_change: update.quantity,
            previous_quantity: 0, // Será calculado automaticamente
            new_quantity: update.quantity,
            reason: update.reason || 'Atualização em lote'
          })
      );

      await Promise.all(transactionPromises);

      await loadInventory();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erro ao atualizar estoque em lote');
    }
  }, [loadInventory]);

  // Importar estoque via CSV
  const importStock = useCallback(async (csvData: string) => {
    try {
      const lines = csvData.split('\n').filter(line => line.trim());
      const updates: StockUpdate[] = [];

      // CSV import currently parses only quantity updates. The SKU column, if present
      // in the CSV, is ignored — sellers edit SKU via inline edit in the grid.

      for (let i = 1; i < lines.length; i++) { // Pular cabeçalho (i=0)
        const [productId, sizeId, colorId, quantity, reason] = lines[i].split(',');

        if (productId && quantity) {
          // Buscar inventory_id baseado nos parâmetros
          const { data: inventoryItem } = await supabase
            .from('product_inventory')
            .select('id')
            .eq('product_id', productId)
            .or(`size_table_id.eq.${sizeId},subcategory_size_table_id.eq.${sizeId}`)
            .or(`standard_color_id.eq.${colorId},seller_custom_color_id.eq.${colorId}`)
            .single();

          if (inventoryItem) {
            updates.push({
              id: inventoryItem.id,
              quantity: parseInt(quantity),
              reason: reason || 'Importação CSV'
            });
          }
        }
      }

      if (updates.length > 0) {
        await bulkUpdateStock(updates);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erro ao importar estoque');
    }
  }, [bulkUpdateStock]);

  // Exportar estoque para CSV (formato compatível com Excel pt-BR)
  const exportStock = useCallback(async (): Promise<string> => {
    try {
      // BOM UTF-8 para Excel interpretar acentos corretamente
      const BOM = '\uFEFF';
      // Separador ponto-e-vírgula para locale pt-BR do Excel
      const SEP = ';';
      const csvHeader = [
        'Produto',
        'Código do Produto',
        'Categoria',
        'Subcategoria',
        'Tamanho',
        'Cor',
        'SKU',
        'Quantidade',
        'Qtd Reservada',
        'Qtd Disponível',
        'Status',
        'Ativo',
        'Última Atualização'
      ].join(SEP) + '\n';

      const statusLabels: Record<string, string> = {
        ACTIVE: 'Ativo',
        DISCONTINUED: 'Descontinuado',
        SOLD_OUT: 'Esgotado',
        DRAFT: 'Rascunho',
        ARCHIVED: 'Arquivado'
      };

      // Escapar campos com ponto-e-vírgula, aspas ou quebra de linha
      const escape = (val: string) => {
        if (val.includes(SEP) || val.includes('"') || val.includes('\n')) {
          return `"${val.replace(/"/g, '""')}"`;
        }
        return val;
      };

      const csvRows = inventory.map(item => {
        const updatedAt = new Date(item.lastUpdated).toLocaleDateString('pt-BR', {
          day: '2-digit',
          month: '2-digit',
          year: 'numeric',
          hour: '2-digit',
          minute: '2-digit'
        });
        const status = statusLabels[item.productStatus] || item.productStatus;
        return [
          escape(item.productName),
          item.productId,
          escape(item.categoryName),
          escape(item.subcategoryName),
          escape(item.sizeName),
          escape(item.colorName),
          escape(item.sku ?? ''),
          item.quantity,
          item.reservedQuantity,
          item.availableQuantity,
          escape(status),
          item.isActive ? 'Sim' : 'Não',
          updatedAt
        ].join(SEP);
      }).join('\n');

      return BOM + csvHeader + csvRows;
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erro ao exportar estoque');
      return '';
    }
  }, [inventory]);

  // Obter relatório de estoque
  const getStockReport = useCallback(async (): Promise<StockReport> => {
    try {
      // Buscar status e preços dos produtos
      const productIds = [...new Set(inventory.map(item => item.productId))];
      
      if (productIds.length === 0) {
        return {
          totalProducts: 0,
          activeProducts: 0,
          totalStock: 0,
          stockValue: 0,
          availableStock: 0,
          reservedStock: 0,
          lowStockItems: 0,
          outOfStockItems: 0,
          lastUpdated: new Date().toISOString()
        };
      }
      
      let productsQuery = supabase
        .from('products')
        .select('id, status, price, sale_price')
        .in('id', productIds);
      
      // Se sellerId foi fornecido, garantir que todos os produtos pertencem ao vendedor
      if (sellerId) {
        productsQuery = productsQuery.eq('seller_id', sellerId);
      }
      
      const { data: productsData } = await productsQuery;

      // Criar mapa de produtos ativos (para disponível, estoque baixo e sem estoque)
      const activeProductIds = new Set(
        productsData
          ?.filter(p => p.status === 'ACTIVE')
          .map(p => p.id) || []
      );

      // Criar mapa de produtos válidos (ativos, inativos e esgotados - excluindo rascunhos e arquivados)
      const validProductIds = new Set(
        productsData
          ?.filter(p => ['ACTIVE', 'DISCONTINUED', 'SOLD_OUT'].includes(p.status))
          .map(p => p.id) || []
      );

      // Criar mapa de preços dos produtos (sale_price se existir, senão price)
      const productPriceMap = new Map(
        productsData?.map(p => [
          p.id,
          p.sale_price && p.sale_price > 0 ? p.sale_price : p.price
        ]) || []
      );

      // Garantir que apenas produtos retornados da query sejam considerados (já filtrados por sellerId)
      const validProductIdsFromQuery = new Set(productsData?.map((p: any) => p.id) || []);
      
      // Filtrar inventário apenas para produtos ativos (para métricas de disponibilidade)
      const activeInventory = inventory.filter(item => 
        activeProductIds.has(item.productId) && validProductIdsFromQuery.has(item.productId)
      );

      // Filtrar inventário para produtos válidos (para total de produtos e estoque total)
      const validInventory = inventory.filter(item => 
        validProductIds.has(item.productId) && validProductIdsFromQuery.has(item.productId)
      );

      // Calcular total de produtos e estoque total apenas com produtos válidos (ativos, inativos e esgotados)
      const totalProducts = new Set(validInventory.map(item => item.productId)).size;
      const totalStock = validInventory.reduce((sum, item) => sum + item.quantity, 0);
      
      // Calcular valor em estoque (quantity * preço de venda) apenas para produtos válidos
      const stockValue = validInventory.reduce((sum, item) => {
        const price = productPriceMap.get(item.productId) || 0;
        return sum + (item.quantity * price);
      }, 0);
      
      // Calcular produtos ativos (apenas status ACTIVE)
      const activeProducts = new Set(activeInventory.map(item => item.productId)).size;
      
      // Calcular availableStock apenas para produtos ativos
      const availableStock = activeInventory.reduce((sum, item) => sum + item.availableQuantity, 0);
      const reservedStock = inventory.reduce((sum, item) => sum + item.reservedQuantity, 0);
      
      // Estoque baixo e sem estoque também consideram apenas produtos ativos
      const lowStockItems = activeInventory.filter(item => item.availableQuantity <= 5).length;
      const outOfStockItems = activeInventory.filter(item => item.availableQuantity <= 0).length;
      const lastUpdated = new Date().toISOString();

      return {
        totalProducts,
        activeProducts,
        totalStock,
        stockValue,
        availableStock,
        reservedStock,
        lowStockItems,
        outOfStockItems,
        lastUpdated
      };
    } catch (err) {
      console.error('Erro ao gerar relatório:', err);
      return {
        totalProducts: 0,
        activeProducts: 0,
        totalStock: 0,
        stockValue: 0,
        availableStock: 0,
        reservedStock: 0,
        lowStockItems: 0,
        outOfStockItems: 0,
        lastUpdated: new Date().toISOString()
      };
    }
  }, [inventory, sellerId]);

  // Obter itens com estoque baixo
  const getLowStockItems = useCallback(async (): Promise<ProductInventoryItem[]> => {
    return inventory.filter(item => item.availableQuantity <= 5);
  }, [inventory]);

  // Atualizar estoque
  const refreshInventory = useCallback(async () => {
    await loadInventory();
  }, [loadInventory]);

  // Atualizar SKU de uma variante
  const updateSku = useCallback(async (inventoryId: string, newSku: string) => {
    const normalized = newSku.trim() || null;
    const { error } = await supabase
      .from('product_inventory')
      .update({ sku: normalized, updated_at: new Date().toISOString() })
      .eq('id', inventoryId);

    if (error) {
      console.error('❌ [STOCK] Erro ao atualizar SKU:', error);
      throw error;
    }

    setInventory((prev) => prev.map((row) =>
      row.id === inventoryId ? { ...row, sku: normalized } : row
    ));
  }, []);

  // Sincronizar com vendas
  const syncWithSales = useCallback(async () => {
    try {
      // Buscar transações recentes
      const { data: transactions } = await supabase
        .from('inventory_transactions')
        .select('*')
        .gte('created_at', new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString())
        .order('created_at', { ascending: false });

      if (transactions && transactions.length > 0) {
        await loadInventory();
      }
    } catch (err) {
      console.error('Erro ao sincronizar com vendas:', err);
    }
  }, [loadInventory]);

  // Carregar estoque ao montar - apenas se sellerId estiver disponível
  useEffect(() => {
    if (sellerId) {
      console.log('🔄 [STOCK] Carregando inventory para sellerId:', sellerId);
      loadInventory();
    } else {
      console.warn('⚠️ [STOCK] sellerId não disponível, não carregando inventory');
      setInventory([]);
    }
  }, [loadInventory, sellerId]);

  return {
    inventory,
    isLoading,
    error,
    addStock,
    updateStock,
    removeStock,
    bulkUpdateStock,
    importStock,
    exportStock,
    updateSku,
    getStockReport,
    getLowStockItems,
    refreshInventory,
    syncWithSales
  };
}
