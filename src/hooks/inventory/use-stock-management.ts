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
  sizeId: string | null;
  colorId: string | null;
  sizeName: string;
  colorName: string;
  quantity: number;
  reservedQuantity: number;
  availableQuantity: number;
  isActive: boolean;
  lastUpdated: string;
}

interface StockData {
  productId: string;
  sizeId: string;
  colorId: string;
  quantity: number;
  reason?: string;
}

interface StockUpdate {
  id: string;
  quantity: number;
  reason?: string;
}

interface StockReport {
  totalProducts: number;
  totalStock: number;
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
      let query = supabase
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
          updated_at,
          products(name, seller_id),
          category_size_tables(name),
          subcategory_size_tables(name),
          standard_colors(name, display_name),
          seller_custom_colors(name, display_name)
        `)
        .eq('is_active', true);

      // Filtrar por vendedor se especificado
      if (sellerId) {
        query = query.eq('products.seller_id', sellerId);
      }

      const { data, error: fetchError } = await query;

      if (fetchError) throw fetchError;

      const mappedInventory: ProductInventoryItem[] = data?.map(item => ({
        id: item.id,
        productId: item.product_id,
        productName: item.products?.[0]?.name || 'Produto',
        sizeId: item.size_table_id || item.subcategory_size_table_id,
        colorId: item.standard_color_id || item.seller_custom_color_id,
        sizeName: item.category_size_tables?.[0]?.name || 
                 item.subcategory_size_tables?.[0]?.name || 
                 item.size_name || 'N/A',
        colorName: item.standard_colors?.[0]?.display_name || 
                  item.seller_custom_colors?.[0]?.display_name ||
                  item.standard_colors?.[0]?.name ||
                  item.seller_custom_colors?.[0]?.name ||
                  item.color_name || 'N/A',
        quantity: item.quantity,
        reservedQuantity: item.reserved_quantity,
        availableQuantity: item.available_quantity,
        isActive: item.is_active,
        lastUpdated: item.updated_at
      })) || [];

      setInventory(mappedInventory);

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
      const { error: updateError } = await supabase
        .from('product_inventory')
        .update({ 
          quantity: stockData.quantity,
          updated_at: new Date().toISOString()
        })
        .eq('product_id', stockData.productId)
        .or(`size_table_id.eq.${stockData.sizeId},subcategory_size_table_id.eq.${stockData.sizeId}`)
        .or(`standard_color_id.eq.${stockData.colorId},seller_custom_color_id.eq.${stockData.colorId}`);

      if (updateError) throw updateError;

      // Registrar transação
      await supabase
        .from('inventory_transactions')
        .insert({
          product_id: stockData.productId,
          transaction_type: 'adjustment',
          quantity_change: stockData.quantity,
          previous_quantity: 0, // Será calculado automaticamente
          new_quantity: stockData.quantity,
          reason: stockData.reason || 'Estoque atualizado pelo vendedor'
        });

      await loadInventory();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erro ao atualizar estoque');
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

      for (let i = 1; i < lines.length; i++) { // Pular cabeçalho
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

  // Exportar estoque para CSV
  const exportStock = useCallback(async (): Promise<string> => {
    try {
      const csvHeader = 'Product ID,Size ID,Color ID,Quantity,Last Updated\n';
      const csvRows = inventory.map(item => 
        `${item.productId},${item.sizeId || ''},${item.colorId || ''},${item.quantity},${item.lastUpdated}`
      ).join('\n');
      
      return csvHeader + csvRows;
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erro ao exportar estoque');
      return '';
    }
  }, [inventory]);

  // Obter relatório de estoque
  const getStockReport = useCallback(async (): Promise<StockReport> => {
    try {
      const totalProducts = new Set(inventory.map(item => item.productId)).size;
      const totalStock = inventory.reduce((sum, item) => sum + item.quantity, 0);
      const availableStock = inventory.reduce((sum, item) => sum + item.availableQuantity, 0);
      const reservedStock = inventory.reduce((sum, item) => sum + item.reservedQuantity, 0);
      const lowStockItems = inventory.filter(item => item.availableQuantity <= 5).length;
      const outOfStockItems = inventory.filter(item => item.availableQuantity <= 0).length;
      const lastUpdated = new Date().toISOString();

      return {
        totalProducts,
        totalStock,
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
        totalStock: 0,
        availableStock: 0,
        reservedStock: 0,
        lowStockItems: 0,
        outOfStockItems: 0,
        lastUpdated: new Date().toISOString()
      };
    }
  }, [inventory]);

  // Obter itens com estoque baixo
  const getLowStockItems = useCallback(async (): Promise<ProductInventoryItem[]> => {
    return inventory.filter(item => item.availableQuantity <= 5);
  }, [inventory]);

  // Atualizar estoque
  const refreshInventory = useCallback(async () => {
    await loadInventory();
  }, [loadInventory]);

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

  // Carregar estoque ao montar
  useEffect(() => {
    loadInventory();
  }, [loadInventory]);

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
    getStockReport,
    getLowStockItems,
    refreshInventory,
    syncWithSales
  };
}
