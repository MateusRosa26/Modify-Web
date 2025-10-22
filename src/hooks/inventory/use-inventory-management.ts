// =====================================================
// HOOK: useInventoryManagement
// Gestão completa de estoque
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

interface ProductExclusivity {
  id: string;
  productId: string;
  exclusivityType: 'open_collection' | 'unique_piece' | 'drop' | 'on_demand' | 'upcycling';
  displayTag: string;
  isHighlighted: boolean;
  allowRestock: boolean;
  maxQuantity: number | null;
  deliveryDays: number | null;
}

interface SaleData {
  productId: string;
  sizeId: string;
  colorId: string;
  quantity: number;
  orderId: string;
  userId: string;
}

interface RefundData {
  productId: string;
  sizeId: string;
  colorId: string;
  quantity: number;
  orderId: string;
  userId: string;
}

interface StockData {
  productId: string;
  sizeId: string;
  colorId: string;
  quantity: number;
  reason?: string;
}

interface AdjustmentData {
  productId: string;
  sizeId: string;
  colorId: string;
  quantityChange: number;
  reason: string;
}

interface AvailabilityRequest {
  productId: string;
  sizeId?: string;
  colorId?: string;
  quantity?: number;
}

interface AvailabilityResult {
  isAvailable: boolean;
  availableQuantity: number;
  reason?: string;
  alternatives?: SizeColorCombination[];
}

interface SizeColorCombination {
  sizeId: string;
  colorId: string;
  sizeName: string;
  colorName: string;
  availableQuantity: number;
}

interface SaleResult {
  success: boolean;
  error?: string;
  availableQuantity?: number;
  transactionId?: string;
}

interface RefundResult {
  success: boolean;
  error?: string;
  availableQuantity?: number;
}

// Removed unused interfaces

interface UseInventoryManagementReturn {
  // Estado do estoque
  inventory: ProductInventoryItem[];
  exclusivity: ProductExclusivity | null;
  isLoading: boolean;
  error: string | null;
  
  // Operações de venda
  processSale: (saleData: SaleData) => Promise<SaleResult>;
  processRefund: (refundData: RefundData) => Promise<RefundResult>;
  
  // Operações de estoque
  addStock: (stockData: StockData) => Promise<void>;
  adjustStock: (adjustmentData: AdjustmentData) => Promise<void>;
  
  // Verificações de disponibilidade
  checkAvailability: (request: AvailabilityRequest) => Promise<AvailabilityResult>;
  getAvailableCombinations: (productId: string) => Promise<SizeColorCombination[]>;
  
  // Atualizações automáticas
  refreshAll: () => Promise<void>;
  syncWithOrders: () => Promise<void>;
}

export function useInventoryManagement(productId: string): UseInventoryManagementReturn {
  const [inventory, setInventory] = useState<ProductInventoryItem[]>([]);
  const [exclusivity, setExclusivity] = useState<ProductExclusivity | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Carregar dados do produto
  const loadProductData = useCallback(async () => {
    if (!productId) return;

    setIsLoading(true);
    setError(null);

    try {
      // Carregar estoque
      const { data: inventoryData, error: inventoryError } = await supabase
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
        .eq('is_active', true);

      if (inventoryError) throw inventoryError;

      // Carregar exclusividade
      const { data: exclusivityData, error: exclusivityError } = await supabase
        .from('product_exclusivity')
        .select('*')
        .eq('product_id', productId)
        .single();

      if (exclusivityError && exclusivityError.code !== 'PGRST116') {
        throw exclusivityError;
      }

      // Mapear estoque
      const mappedInventory: ProductInventoryItem[] = inventoryData?.map(item => ({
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

      // Mapear exclusividade
      const mappedExclusivity: ProductExclusivity | null = exclusivityData ? {
        id: exclusivityData.id,
        productId: exclusivityData.product_id,
        exclusivityType: exclusivityData.exclusivity_type,
        displayTag: exclusivityData.display_tag,
        isHighlighted: exclusivityData.is_highlighted,
        allowRestock: exclusivityData.allow_restock,
        maxQuantity: exclusivityData.max_quantity,
        deliveryDays: exclusivityData.delivery_days
      } : null;

      setInventory(mappedInventory);
      setExclusivity(mappedExclusivity);

    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erro ao carregar dados do produto');
    } finally {
      setIsLoading(false);
    }
  }, [productId]);

  // Processar venda
  const processSale = useCallback(async (saleData: SaleData): Promise<SaleResult> => {
    try {
      const { data, error: saleError } = await supabase
        .rpc('process_inventory_sale', {
          product_id: saleData.productId,
          size_id: saleData.sizeId,
          color_id: saleData.colorId,
          quantity: saleData.quantity,
          order_id: saleData.orderId,
          user_id: saleData.userId
        });

      if (saleError) throw saleError;

      if (data?.success) {
        await loadProductData();
        return {
          success: true,
          availableQuantity: data.availableQuantity,
          transactionId: data.transactionId
        };
      } else {
        return {
          success: false,
          error: data?.error || 'Erro ao processar venda'
        };
      }
    } catch (err) {
      return {
        success: false,
        error: err instanceof Error ? err.message : 'Erro interno do servidor'
      };
    }
  }, [loadProductData]);

  // Processar reembolso
  const processRefund = useCallback(async (refundData: RefundData): Promise<RefundResult> => {
    try {
      // Fetch current quantity and update
      const { data: currentItem, error: fetchError } = await supabase
        .from('product_inventory')
        .select('quantity')
        .eq('product_id', refundData.productId)
        .or(`size_table_id.eq.${refundData.sizeId},subcategory_size_table_id.eq.${refundData.sizeId}`)
        .or(`standard_color_id.eq.${refundData.colorId},seller_custom_color_id.eq.${refundData.colorId}`)
        .single();

      if (fetchError) throw fetchError;

      const { error: refundError } = await supabase
        .from('product_inventory')
        .update({ 
          quantity: (currentItem?.quantity || 0) + refundData.quantity,
          updated_at: new Date().toISOString()
        })
        .eq('product_id', refundData.productId)
        .or(`size_table_id.eq.${refundData.sizeId},subcategory_size_table_id.eq.${refundData.sizeId}`)
        .or(`standard_color_id.eq.${refundData.colorId},seller_custom_color_id.eq.${refundData.colorId}`);

      if (refundError) throw refundError;

      // Registrar transação de reembolso
      await supabase
        .from('inventory_transactions')
        .insert({
          product_id: refundData.productId,
          transaction_type: 'restock',
          quantity_change: refundData.quantity,
          previous_quantity: 0, // Será calculado automaticamente
          new_quantity: refundData.quantity,
          order_id: refundData.orderId,
          user_id: refundData.userId,
          reason: 'Reembolso processado'
        });

      await loadProductData();

      return {
        success: true,
        availableQuantity: refundData.quantity
      };
    } catch (err) {
      return {
        success: false,
        error: err instanceof Error ? err.message : 'Erro ao processar reembolso'
      };
    }
  }, [loadProductData]);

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
          reason: stockData.reason || 'Estoque adicionado'
        });

      await loadProductData();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erro ao adicionar estoque');
    }
  }, [loadProductData]);

  // Ajustar estoque
  const adjustStock = useCallback(async (adjustmentData: AdjustmentData) => {
    try {
      // Fetch current quantity first
      const { data: currentItem, error: fetchError } = await supabase
        .from('product_inventory')
        .select('quantity')
        .eq('product_id', adjustmentData.productId)
        .or(`size_table_id.eq.${adjustmentData.sizeId},subcategory_size_table_id.eq.${adjustmentData.sizeId}`)
        .or(`standard_color_id.eq.${adjustmentData.colorId},seller_custom_color_id.eq.${adjustmentData.colorId}`)
        .single();

      if (fetchError) throw fetchError;

      const { error: adjustError } = await supabase
        .from('product_inventory')
        .update({ 
          quantity: (currentItem?.quantity || 0) + adjustmentData.quantityChange,
          updated_at: new Date().toISOString()
        })
        .eq('product_id', adjustmentData.productId)
        .or(`size_table_id.eq.${adjustmentData.sizeId},subcategory_size_table_id.eq.${adjustmentData.sizeId}`)
        .or(`standard_color_id.eq.${adjustmentData.colorId},seller_custom_color_id.eq.${adjustmentData.colorId}`);

      if (adjustError) throw adjustError;

      // Registrar transação
      await supabase
        .from('inventory_transactions')
        .insert({
          product_id: adjustmentData.productId,
          transaction_type: 'adjustment',
          quantity_change: adjustmentData.quantityChange,
          previous_quantity: 0, // Será calculado automaticamente
          new_quantity: adjustmentData.quantityChange,
          reason: adjustmentData.reason
        });

      await loadProductData();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erro ao ajustar estoque');
    }
  }, [loadProductData]);

  // Verificar disponibilidade
  const checkAvailability = useCallback(async (request: AvailabilityRequest): Promise<AvailabilityResult> => {
    try {
      const { data, error: checkError } = await supabase
        .rpc('check_availability', {
          product_id: request.productId,
          size_id: request.sizeId,
          color_id: request.colorId,
          quantity: request.quantity || 1
        });

      if (checkError) throw checkError;

      return {
        isAvailable: data?.isAvailable || false,
        availableQuantity: data?.availableQuantity || 0,
        reason: data?.reason,
        alternatives: data?.alternatives || []
      };
    } catch (err) {
      return {
        isAvailable: false,
        availableQuantity: 0,
        reason: err instanceof Error ? err.message : 'Erro ao verificar disponibilidade'
      };
    }
  }, []);

  // Obter combinações disponíveis
  const getAvailableCombinations = useCallback(async (productId: string): Promise<SizeColorCombination[]> => {
    try {
      const { data, error: combinationsError } = await supabase
        .from('product_inventory')
        .select(`
          size_table_id,
          subcategory_size_table_id,
          size_name,
          standard_color_id,
          seller_custom_color_id,
          color_name,
          available_quantity,
          category_size_tables(name),
          subcategory_size_tables(name),
          standard_colors(name, display_name),
          seller_custom_colors(name, display_name)
        `)
        .eq('product_id', productId)
        .eq('is_active', true)
        .gt('available_quantity', 0);

      if (combinationsError) throw combinationsError;

      return data?.map(item => ({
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
        availableQuantity: item.available_quantity
      })) || [];
    } catch (err) {
      console.error('Erro ao obter combinações disponíveis:', err);
      return [];
    }
  }, []);

  // Atualizar tudo
  const refreshAll = useCallback(async () => {
    await loadProductData();
  }, [loadProductData]);

  // Sincronizar com pedidos
  const syncWithOrders = useCallback(async () => {
    try {
      // Buscar transações recentes
      const { data: transactions } = await supabase
        .from('inventory_transactions')
        .select('*')
        .eq('product_id', productId)
        .gte('created_at', new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString())
        .order('created_at', { ascending: false });

      if (transactions && transactions.length > 0) {
        await loadProductData();
      }
    } catch (err) {
      console.error('Erro ao sincronizar com pedidos:', err);
    }
  }, [productId, loadProductData]);

  // Carregar dados ao montar
  useEffect(() => {
    loadProductData();
  }, [loadProductData]);

  return {
    inventory,
    exclusivity,
    isLoading,
    error,
    processSale,
    processRefund,
    addStock,
    adjustStock,
    checkAvailability,
    getAvailableCombinations,
    refreshAll,
    syncWithOrders
  };
}
