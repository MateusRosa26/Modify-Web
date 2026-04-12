// =====================================================
// HOOK: useProductInventory
// Gerenciar estoque de um produto específico
// =====================================================

import { useState, useEffect, useCallback } from 'react';
import { supabase } from '../../lib/supabase';

interface ProductInventoryItem {
  id: string;
  productId: string;
  sizeId: string | null;
  colorId: string | null;
  sizeName: string;
  colorName: string;
  quantity: number;
  reservedQuantity: number;
  availableQuantity: number;
  isActive: boolean;
}

interface UseProductInventoryReturn {
  inventory: ProductInventoryItem[];
  totalStock: number;
  availableStock: number;
  reservedStock: number;
  isLoading: boolean;
  error: string | null;
  
  // Operações de estoque
  updateStock: (sizeId: string, colorId: string, quantity: number) => Promise<void>;
  reserveStock: (sizeId: string, colorId: string, quantity: number) => Promise<void>;
  releaseStock: (sizeId: string, colorId: string, quantity: number) => Promise<void>;
  sellStock: (sizeId: string, colorId: string, quantity: number, orderId: string) => Promise<void>;
  
  // Verificações de disponibilidade
  isSizeAvailable: (sizeId: string) => boolean;
  isColorAvailable: (colorId: string) => boolean;
  isCombinationAvailable: (sizeId: string, colorId: string) => boolean;
  getAvailableQuantity: (sizeId: string, colorId: string) => number;
  
  // Atualizações automáticas
  refreshInventory: () => Promise<void>;
  syncWithSales: () => Promise<void>;
}

export function useProductInventory(productId: string): UseProductInventoryReturn {
  const [inventory, setInventory] = useState<ProductInventoryItem[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Calcular totais
  const totalStock = inventory.reduce((sum, item) => sum + item.quantity, 0);
  const availableStock = inventory.reduce((sum, item) => sum + item.availableQuantity, 0);
  const reservedStock = inventory.reduce((sum, item) => sum + item.reservedQuantity, 0);

  // Carregar estoque do produto
  const loadInventory = useCallback(async () => {
    if (!productId) return;

    setIsLoading(true);
    setError(null);

    try {
      const { data, error: fetchError } = await supabase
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
          category_size_tables(name),
          subcategory_size_tables(name),
          standard_colors(name, display_name),
          seller_custom_colors(name, display_name)
        `)
        .eq('product_id', productId)
        .eq('is_active', true)
        .order('size_name', { ascending: true })
        .order('color_name', { ascending: true });

      if (fetchError) throw fetchError;

      const mappedInventory: ProductInventoryItem[] = data?.map(item => ({
        id: item.id,
        productId: item.product_id,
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
        isActive: item.is_active
      })) || [];

      setInventory(mappedInventory);

    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erro ao carregar estoque');
    } finally {
      setIsLoading(false);
    }
  }, [productId]);

  // Atualizar estoque
  const updateStock = useCallback(async (sizeId: string, colorId: string, quantity: number) => {
    try {
      const { error: updateError } = await supabase
        .from('product_inventory')
        .update({ 
          quantity,
          updated_at: new Date().toISOString()
        })
        .eq('product_id', productId)
        .or(`size_table_id.eq.${sizeId},subcategory_size_table_id.eq.${sizeId}`)
        .or(`standard_color_id.eq.${colorId},seller_custom_color_id.eq.${colorId}`);

      if (updateError) throw updateError;

      await loadInventory();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erro ao atualizar estoque');
    }
  }, [productId, loadInventory]);

  // Reservar estoque
  const reserveStock = useCallback(async (sizeId: string, colorId: string, quantity: number) => {
    try {
      const { error: reserveError } = await supabase
        .rpc('reserve_inventory', {
          product_id: productId,
          size_id: sizeId,
          color_id: colorId,
          quantity,
          expires_in_minutes: 15
        });

      if (reserveError) throw reserveError;

      await loadInventory();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erro ao reservar estoque');
    }
  }, [productId, loadInventory]);

  // Liberar estoque
  const releaseStock = useCallback(async (sizeId: string, colorId: string, quantity: number) => {
    try {
      // Fetch current reserved quantity first
      const { data: currentItem, error: fetchError } = await supabase
        .from('product_inventory')
        .select('reserved_quantity')
        .eq('product_id', productId)
        .or(`size_table_id.eq.${sizeId},subcategory_size_table_id.eq.${sizeId}`)
        .or(`standard_color_id.eq.${colorId},seller_custom_color_id.eq.${colorId}`)
        .single();

      if (fetchError) throw fetchError;

      const { error: releaseError } = await supabase
        .from('product_inventory')
        .update({ 
          reserved_quantity: Math.max(0, (currentItem?.reserved_quantity || 0) - quantity),
          updated_at: new Date().toISOString()
        })
        .eq('product_id', productId)
        .or(`size_table_id.eq.${sizeId},subcategory_size_table_id.eq.${sizeId}`)
        .or(`standard_color_id.eq.${colorId},seller_custom_color_id.eq.${colorId}`);

      if (releaseError) throw releaseError;

      await loadInventory();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erro ao liberar estoque');
    }
  }, [productId, loadInventory]);

  // Vender estoque
  const sellStock = useCallback(async (sizeId: string, colorId: string, quantity: number, orderId: string) => {
    try {
      const { error: sellError } = await supabase
        .rpc('process_inventory_sale', {
          product_id: productId,
          size_id: sizeId,
          color_id: colorId,
          quantity,
          order_id: orderId
        });

      if (sellError) throw sellError;

      await loadInventory();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erro ao processar venda');
    }
  }, [productId, loadInventory]);

  // Verificar se tamanho está disponível
  const isSizeAvailable = useCallback((sizeId: string): boolean => {
    return inventory.some(item => 
      (item.sizeId === sizeId) && 
      item.isActive && 
      item.availableQuantity > 0
    );
  }, [inventory]);

  // Verificar se cor está disponível
  const isColorAvailable = useCallback((colorId: string): boolean => {
    return inventory.some(item => 
      (item.colorId === colorId) && 
      item.isActive && 
      item.availableQuantity > 0
    );
  }, [inventory]);

  // Verificar se combinação está disponível
  const isCombinationAvailable = useCallback((sizeId: string, colorId: string): boolean => {
    return inventory.some(item => 
      (item.sizeId === sizeId) && 
      (item.colorId === colorId) && 
      item.isActive && 
      item.availableQuantity > 0
    );
  }, [inventory]);

  // Obter quantidade disponível
  const getAvailableQuantity = useCallback((sizeId: string, colorId: string): number => {
    const item = inventory.find(i => 
      (i.sizeId === sizeId) && (i.colorId === colorId)
    );
    return item?.availableQuantity || 0;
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
        .eq('product_id', productId)
        .gte('created_at', new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString())
        .order('created_at', { ascending: false });

      if (transactions && transactions.length > 0) {
        await loadInventory();
      }
    } catch (err) {
      console.error('Erro ao sincronizar com vendas:', err);
    }
  }, [productId, loadInventory]);

  // Carregar estoque ao montar
  useEffect(() => {
    loadInventory();
  }, [loadInventory]);

  return {
    inventory,
    totalStock,
    availableStock,
    reservedStock,
    isLoading,
    error,
    updateStock,
    reserveStock,
    releaseStock,
    sellStock,
    isSizeAvailable,
    isColorAvailable,
    isCombinationAvailable,
    getAvailableQuantity,
    refreshInventory,
    syncWithSales
  };
}
