// =====================================================
// HOOK: useProductModal
// Gerenciar estado do modal de produto com seleção interativa
// =====================================================

import { useState, useCallback } from 'react';
import { supabase } from '../../lib/supabase';

interface ProductModalState {
  productId: string;
  hasSizes: boolean;
  hasColors: boolean;
  sizes: SizeOption[];
  colors: ColorOption[];
  selectedSize: string | null;
  selectedColor: string | null;
  isAvailable: boolean;
  availableQuantity: number;
  isLoading: boolean;
  error: string | null;
}

interface SizeOption {
  id: string;
  name: string;
  isAvailable: boolean;
  availableQuantity: number;
}

interface ColorOption {
  id: string;
  name: string;
  isAvailable: boolean;
  availableQuantity: number;
}

interface UseProductModalReturn {
  state: ProductModalState;
  selectSize: (sizeId: string) => Promise<void>;
  selectColor: (colorId: string) => Promise<void>;
  resetSelection: () => void;
  loadProductData: (productId: string) => Promise<void>;
}

export function useProductModal(): UseProductModalReturn {
  const [state, setState] = useState<ProductModalState>({
    productId: '',
    hasSizes: false,
    hasColors: false,
    sizes: [],
    colors: [],
    selectedSize: null,
    selectedColor: null,
    isAvailable: false,
    availableQuantity: 0,
    isLoading: false,
    error: null,
  });

  // Carregar dados iniciais do produto
  const loadProductData = useCallback(async (productId: string) => {
    setState(prev => ({ ...prev, isLoading: true, error: null }));

    try {
      // Buscar dados do produto diretamente da tabela product_inventory
      const { data: inventoryData, error: inventoryError } = await supabase
        .from('product_inventory')
        .select(`
          size_table_id,
          subcategory_size_table_id,
          size_name,
          standard_color_id,
          seller_custom_color_id,
          color_name,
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

      // Processar dados para detectar se tem tamanhos/cores
      const hasSizes = inventoryData?.some((item: any) => 
        item.size_table_id || item.subcategory_size_table_id || item.size_name
      ) || false;

      const hasColors = inventoryData?.some((item: any) => 
        item.standard_color_id || item.seller_custom_color_id || item.color_name
      ) || false;

      // Processar tamanhos
      const sizesMap = new Map();
      inventoryData?.forEach((item: any) => {
        if (item.size_table_id || item.subcategory_size_table_id || item.size_name) {
          const sizeId = item.size_table_id || item.subcategory_size_table_id;
          const sizeName = item.category_size_tables?.name || 
                          item.subcategory_size_tables?.name || 
                          item.size_name;
          
          if (sizesMap.has(sizeId)) {
            const existing = sizesMap.get(sizeId);
            existing.availableQuantity += item.available_quantity;
            existing.isAvailable = existing.isAvailable || item.is_active;
          } else {
            sizesMap.set(sizeId, {
              id: sizeId,
              name: sizeName,
              availableQuantity: item.available_quantity,
              isAvailable: item.is_active && item.available_quantity > 0
            });
          }
        }
      });

      // Processar cores
      const colorsMap = new Map();
      inventoryData?.forEach((item: any) => {
        if (item.standard_color_id || item.seller_custom_color_id || item.color_name) {
          const colorId = item.standard_color_id || item.seller_custom_color_id;
          const colorName = item.standard_colors?.display_name || 
                           item.seller_custom_colors?.display_name ||
                           item.standard_colors?.name ||
                           item.seller_custom_colors?.name ||
                           item.color_name;
          
          if (colorsMap.has(colorId)) {
            const existing = colorsMap.get(colorId);
            existing.availableQuantity += item.available_quantity;
            existing.isAvailable = existing.isAvailable || item.is_active;
          } else {
            colorsMap.set(colorId, {
              id: colorId,
              name: colorName,
              availableQuantity: item.available_quantity,
              isAvailable: item.is_active && item.available_quantity > 0
            });
          }
        }
      });

      setState(prev => ({
        ...prev,
        productId,
        hasSizes,
        hasColors,
        sizes: Array.from(sizesMap.values()),
        colors: Array.from(colorsMap.values()),
        isLoading: false,
      }));

    } catch (error) {
      setState(prev => ({
        ...prev,
        error: error instanceof Error ? error.message : 'Erro ao carregar produto',
        isLoading: false,
      }));
    }
  }, []);

  // Selecionar tamanho
  const selectSize = useCallback(async (sizeId: string) => {
    setState(prev => ({ ...prev, isLoading: true, error: null }));

    try {
      // Buscar cores disponíveis para o tamanho selecionado
      const { data: inventoryData, error: inventoryError } = await supabase
        .from('product_inventory')
        .select(`
          standard_color_id,
          seller_custom_color_id,
          color_name,
          available_quantity,
          is_active,
          standard_colors(name, display_name),
          seller_custom_colors(name, display_name)
        `)
        .eq('product_id', state.productId)
        .eq('is_active', true)
        .or(`size_table_id.eq.${sizeId},subcategory_size_table_id.eq.${sizeId}`);

      if (inventoryError) throw inventoryError;

      // Processar cores para o tamanho selecionado
      const colorsMap = new Map();
      inventoryData?.forEach((item: any) => {
        if (item.standard_color_id || item.seller_custom_color_id || item.color_name) {
          const colorId = item.standard_color_id || item.seller_custom_color_id;
          const colorName = item.standard_colors?.display_name || 
                           item.seller_custom_colors?.display_name ||
                           item.standard_colors?.name ||
                           item.seller_custom_colors?.name ||
                           item.color_name;
          
          if (colorsMap.has(colorId)) {
            const existing = colorsMap.get(colorId);
            existing.availableQuantity += item.available_quantity;
            existing.isAvailable = existing.isAvailable || item.is_active;
          } else {
            colorsMap.set(colorId, {
              id: colorId,
              name: colorName,
              availableQuantity: item.available_quantity,
              isAvailable: item.is_active && item.available_quantity > 0
            });
          }
        }
      });

      // Verificar disponibilidade se produto não tem cores
      let isAvailable = false;
      let availableQuantity = 0;

      if (!state.hasColors) {
        const { data: availability, error: availabilityError } = await supabase
          .rpc('check_availability', {
            product_id: state.productId,
            size_id: sizeId,
            color_id: null,
            quantity: 1
          });

        if (availabilityError) throw availabilityError;

        isAvailable = availability?.isAvailable || false;
        availableQuantity = availability?.availableQuantity || 0;
      }

      setState(prev => ({
        ...prev,
        selectedSize: sizeId,
        selectedColor: null, // Reset cor ao selecionar tamanho
        colors: Array.from(colorsMap.values()),
        isAvailable,
        availableQuantity,
        isLoading: false,
      }));

    } catch (error) {
      setState(prev => ({
        ...prev,
        error: error instanceof Error ? error.message : 'Erro ao selecionar tamanho',
        isLoading: false,
      }));
    }
  }, [state.productId, state.hasColors]);

  // Selecionar cor
  const selectColor = useCallback(async (colorId: string) => {
    setState(prev => ({ ...prev, isLoading: true, error: null }));

    try {
      // Verificar disponibilidade da combinação
      const { data: availability, error: availabilityError } = await supabase
        .rpc('check_availability', {
          product_id: state.productId,
          size_id: state.selectedSize,
          color_id: colorId,
          quantity: 1
        });

      if (availabilityError) throw availabilityError;

      setState(prev => ({
        ...prev,
        selectedColor: colorId,
        isAvailable: availability?.isAvailable || false,
        availableQuantity: availability?.availableQuantity || 0,
        isLoading: false,
      }));

    } catch (error) {
      setState(prev => ({
        ...prev,
        error: error instanceof Error ? error.message : 'Erro ao selecionar cor',
        isLoading: false,
      }));
    }
  }, [state.productId, state.selectedSize]);

  // Resetar seleção
  const resetSelection = useCallback(() => {
    setState(prev => ({
      ...prev,
      selectedSize: null,
      selectedColor: null,
      isAvailable: false,
      availableQuantity: 0,
    }));
  }, []);

  return {
    state,
    selectSize,
    selectColor,
    resetSelection,
    loadProductData,
  };
}
