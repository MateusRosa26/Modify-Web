// =====================================================
// HOOK: useInventorySelection
// Gerenciar seleção de tamanho e cor com filtros inteligentes
// =====================================================

import { useState, useCallback } from 'react';
import { supabase } from '../../lib/supabase';

interface InventorySelection {
  productId: string;
  selectedSize: string | null;
  selectedColor: string | null;
  isAvailable: boolean;
  availableQuantity: number;
  canAddToCart: boolean;
}

interface UseInventorySelectionReturn {
  selection: InventorySelection;
  selectSize: (sizeId: string) => Promise<void>;
  selectColor: (colorId: string) => Promise<void>;
  resetSelection: () => void;
  checkAvailability: () => Promise<boolean>;
}

export function useInventorySelection(productId: string): UseInventorySelectionReturn {
  const [selection, setSelection] = useState<InventorySelection>({
    productId,
    selectedSize: null,
    selectedColor: null,
    isAvailable: false,
    availableQuantity: 0,
    canAddToCart: false,
  });

  // Selecionar tamanho
  const selectSize = useCallback(async (sizeId: string) => {
    try {
      // Atualizar seleção de tamanho
      setSelection(prev => ({
        ...prev,
        selectedSize: sizeId,
        selectedColor: null, // Reset cor ao selecionar tamanho
        isAvailable: false,
        availableQuantity: 0,
        canAddToCart: false,
      }));

      // Verificar se produto tem cores diretamente da tabela
      const { data: inventoryData } = await supabase
        .from('product_inventory')
        .select('standard_color_id, seller_custom_color_id, color_name')
        .eq('product_id', productId)
        .eq('is_active', true)
        .limit(1);

      const hasColors = inventoryData?.some((item: any) => 
        item.standard_color_id || item.seller_custom_color_id || item.color_name
      ) || false;

      if (hasColors) {
        // Se tem cores, aguardar seleção de cor
        return;
      }

      // Se não tem cores, verificar disponibilidade imediatamente
      const { data: availability } = await supabase
        .rpc('check_availability', {
          product_id: productId,
          size_id: sizeId,
          color_id: null,
          quantity: 1
        });

      setSelection(prev => ({
        ...prev,
        isAvailable: availability?.isAvailable || false,
        availableQuantity: availability?.availableQuantity || 0,
        canAddToCart: availability?.isAvailable || false,
      }));

    } catch (error) {
      console.error('Erro ao selecionar tamanho:', error);
    }
  }, [productId]);

  // Selecionar cor
  const selectColor = useCallback(async (colorId: string) => {
    try {
      // Atualizar seleção de cor
      setSelection(prev => ({
        ...prev,
        selectedColor: colorId,
        isAvailable: false,
        availableQuantity: 0,
        canAddToCart: false,
      }));

      // Verificar disponibilidade da combinação
      const { data: availability } = await supabase
        .rpc('check_availability', {
          product_id: productId,
          size_id: selection.selectedSize,
          color_id: colorId,
          quantity: 1
        });

      setSelection(prev => ({
        ...prev,
        isAvailable: availability?.isAvailable || false,
        availableQuantity: availability?.availableQuantity || 0,
        canAddToCart: availability?.isAvailable || false,
      }));

    } catch (error) {
      console.error('Erro ao selecionar cor:', error);
    }
  }, [productId, selection.selectedSize]);

  // Resetar seleção
  const resetSelection = useCallback(() => {
    setSelection(prev => ({
      ...prev,
      selectedSize: null,
      selectedColor: null,
      isAvailable: false,
      availableQuantity: 0,
      canAddToCart: false,
    }));
  }, []);

  // Verificar disponibilidade
  const checkAvailability = useCallback(async (): Promise<boolean> => {
    try {
      const { data: availability } = await supabase
        .rpc('check_availability', {
          product_id: productId,
          size_id: selection.selectedSize,
          color_id: selection.selectedColor,
          quantity: 1
        });

      const isAvailable = availability?.isAvailable || false;
      
      setSelection(prev => ({
        ...prev,
        isAvailable,
        availableQuantity: availability?.availableQuantity || 0,
        canAddToCart: isAvailable,
      }));

      return isAvailable;

    } catch (error) {
      console.error('Erro ao verificar disponibilidade:', error);
      return false;
    }
  }, [productId, selection.selectedSize, selection.selectedColor]);

  return {
    selection,
    selectSize,
    selectColor,
    resetSelection,
    checkAvailability,
  };
}
