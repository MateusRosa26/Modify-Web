import { useState, useEffect, useCallback } from 'react';
import { supabase } from '@lib/supabase';
import type { CartItem } from '@contexts/CartContext';

export interface StockValidationResult {
  isValid: boolean;
  errors: Array<{
    itemId: string;
    productName: string;
    message: string;
  }>;
}

export const useStockValidation = (cartItems: CartItem[]) => {
  const [isValidating, setIsValidating] = useState(false);
  const [validationResult, setValidationResult] = useState<StockValidationResult>({
    isValid: true,
    errors: [],
  });

  const validateStock = useCallback(async (): Promise<StockValidationResult> => {
    if (cartItems.length === 0) {
      return { isValid: true, errors: [] };
    }

    setIsValidating(true);
    const errors: StockValidationResult['errors'] = [];

    try {
      // Buscar estoque de todos os produtos do carrinho
      const productIds = [...new Set(cartItems.map(item => item.productId))];
      
      const { data: inventoryData, error: inventoryError } = await supabase
        .from('product_inventory')
        .select('product_id, size_name, color_name, available_quantity')
        .in('product_id', productIds)
        .eq('is_active', true);

      if (inventoryError) {
        throw inventoryError;
      }

      // Validar cada item do carrinho
      for (const item of cartItems) {
        const inventoryItem = inventoryData?.find(
          inv => 
            inv.product_id === item.productId &&
            inv.size_name === item.size &&
            inv.color_name === item.color.name
        );

        if (!inventoryItem) {
          errors.push({
            itemId: item.id,
            productName: item.name,
            message: `Item não encontrado no estoque`,
          });
          continue;
        }

        if (inventoryItem.available_quantity < item.quantity) {
          errors.push({
            itemId: item.id,
            productName: item.name,
            message: `Estoque insuficiente. Disponível: ${inventoryItem.available_quantity}, Solicitado: ${item.quantity}`,
          });
        }

        if (inventoryItem.available_quantity === 0) {
          errors.push({
            itemId: item.id,
            productName: item.name,
            message: `Item fora de estoque`,
          });
        }
      }

      const result: StockValidationResult = {
        isValid: errors.length === 0,
        errors,
      };

      setValidationResult(result);
      return result;
    } catch (error) {
      console.error('Erro ao validar estoque:', error);
      const result: StockValidationResult = {
        isValid: false,
        errors: [{
          itemId: '',
          productName: '',
          message: 'Erro ao verificar estoque. Tente novamente.',
        }],
      };
      setValidationResult(result);
      return result;
    } finally {
      setIsValidating(false);
    }
  }, [cartItems]);

  // Validar automaticamente quando o carrinho mudar
  useEffect(() => {
    if (cartItems.length > 0) {
      validateStock();
    } else {
      setValidationResult({ isValid: true, errors: [] });
    }
  }, [cartItems, validateStock]);

  return {
    isValidating,
    validationResult,
    validateStock,
  };
};

