import { useState, useCallback } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '../../lib/supabase';

export interface DiscountData {
  type: 'percentage' | 'fixed_amount';
  value: number;
  validUntil?: string;
  products: string[];
}

export interface ProductDiscount {
  id: string;
  name: string;
  price: number;
  sale_price: number;
  discount_type: 'percentage' | 'fixed_amount';
  discount_value: number;
  discount_valid_until?: string;
  discount_created_at: string;
}

export function useDiscounts() {
  const queryClient = useQueryClient();

  const calculateDiscountPrice = useCallback((
    originalPrice: number, 
    discountType: 'percentage' | 'fixed_amount', 
    discountValue: number
  ): number => {
    if (discountType === 'percentage') {
      return originalPrice * (1 - discountValue / 100);
    } else {
      return Math.max(0, originalPrice - discountValue);
    }
  }, []);

  const calculateDiscountPercentage = useCallback((
    originalPrice: number, 
    salePrice: number
  ): number => {
    if (originalPrice <= 0) return 0;
    return ((originalPrice - salePrice) / originalPrice) * 100;
  }, []);

  const applyDiscountMutation = useMutation({
    mutationFn: async (data: DiscountData) => {
      const { products, type, value, validUntil } = data;
      
      const updates = products.map(async (productId) => {
        const { data: product, error: fetchError } = await supabase
          .from('products')
          .select('price')
          .eq('id', productId)
          .single();

        if (fetchError) {
          throw fetchError;
        }

        const originalPrice = product.price;
        const salePrice = calculateDiscountPrice(originalPrice, type, value);
        const discountPercentage = calculateDiscountPercentage(originalPrice, salePrice);

        const updateData = {
          sale_price: salePrice,
          discount_type: type,
          discount_value: type === 'percentage' ? discountPercentage : value,
          discount_valid_until: validUntil ? new Date(validUntil).toISOString() : null,
          discount_created_at: new Date().toISOString(),
          updated_at: new Date().toISOString(),
        };

        const { error: updateError } = await supabase
          .from('products')
          .update(updateData)
          .eq('id', productId);

        if (updateError) {
          throw updateError;
        }

        return { productId, originalPrice, salePrice, discountPercentage };
      });

      await Promise.all(updates);
      return data;
    },
    onSuccess: () => {
      // Invalidar a query específica do seller-products
      queryClient.invalidateQueries({ queryKey: ['seller-products'] });
      queryClient.invalidateQueries({ queryKey: ['products'] });
      queryClient.invalidateQueries({ queryKey: ['seller-profile'] });
      // Invalidar produtos da homepage
      queryClient.invalidateQueries({ queryKey: ['products'] });
    },
  });

  const removeDiscountMutation = useMutation({
    mutationFn: async (productIds: string[]) => {
      const { error } = await supabase
        .from('products')
        .update({
          sale_price: null,
          discount_type: null,
          discount_value: null,
          discount_valid_until: null,
          discount_created_at: null,
          updated_at: new Date().toISOString(),
        })
        .in('id', productIds);

      if (error) throw error;
    },
    onSuccess: () => {
      // Invalidar a query específica do seller-products
      queryClient.invalidateQueries({ queryKey: ['seller-products'] });
      queryClient.invalidateQueries({ queryKey: ['products'] });
      queryClient.invalidateQueries({ queryKey: ['seller-profile'] });
      // Invalidar produtos da homepage
      queryClient.invalidateQueries({ queryKey: ['products'] });
    },
  });

  const isDiscountValid = useCallback((validUntil?: string): boolean => {
    if (!validUntil) return true;
    return new Date(validUntil) > new Date();
  }, []);

  const formatValidUntil = useCallback((dateString?: string): string => {
    if (!dateString) return '';
    return new Date(dateString).toLocaleDateString('pt-BR');
  }, []);

  return {
    calculateDiscountPrice,
    calculateDiscountPercentage,
    applyDiscount: applyDiscountMutation.mutateAsync,
    removeDiscount: removeDiscountMutation.mutateAsync,
    isApplyingDiscount: applyDiscountMutation.isPending,
    isRemovingDiscount: removeDiscountMutation.isPending,
    isDiscountValid,
    formatValidUntil,
  };
}
