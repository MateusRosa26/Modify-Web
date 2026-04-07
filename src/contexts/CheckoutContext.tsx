import React, { createContext, useContext, useState, useCallback } from 'react';
import { useAnalyticsUnified } from '../hooks/analytics/use-analytics-unified';
import { useCart } from './CartContext';
import { supabase } from '../lib/supabase';

export interface CheckoutState {
  selectedAddressId: string | null;
  selectedShippingId: string | null;
  selectedShippingName: string | null;
  shippingCost: number;
  shippingEstimatedDays: number | null;
  couponCode: string | null;
  couponSubsidyType: 'seller' | 'platform' | null;
  discountAmount: number;
  couponSource: 'coupon' | 'campaign' | null;
  couponDiscountType: 'percentage' | 'fixed' | 'free_shipping' | null;
  campaignId: string | null;
  couponCodeId: string | null;
  maxDiscountAmount: number | null;
}

interface CheckoutContextType {
  state: CheckoutState;
  setAddress: (addressId: string) => void;
  setShipping: (shippingId: string, cost: number, name?: string, estimatedDays?: number) => void;
  applyCoupon: (code: string, discount: number, subsidyType: 'seller' | 'platform', extra?: {
    source?: 'coupon' | 'campaign';
    discountType?: 'percentage' | 'fixed' | 'free_shipping';
    campaignId?: string;
    couponCodeId?: string;
    maxDiscountAmount?: number | null;
  }) => void;
  removeCoupon: () => void;
  isStep1Valid: () => boolean;
}

const CheckoutContext = createContext<CheckoutContextType | undefined>(undefined);

export const CheckoutProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [state, setState] = useState<CheckoutState>({
    selectedAddressId: null,
    selectedShippingId: null,
    selectedShippingName: null,
    shippingCost: 0,
    shippingEstimatedDays: null,
    couponCode: null,
    couponSubsidyType: null,
    discountAmount: 0,
    couponSource: null,
    couponDiscountType: null,
    campaignId: null,
    couponCodeId: null,
    maxDiscountAmount: null,
  });

  // Hook de analytics unificado
  const { trackEvent } = useAnalyticsUnified();
  // Hook de carrinho: usar itens do checkout (uma loja por vez)
  const { checkoutTotalPrice: totalPrice, checkoutTotalItems: totalItems, checkoutItems } = useCart();

  // Função helper para buscar seller_id do primeiro item do checkout
  const getSellerIdFromCart = useCallback(async (): Promise<string | null> => {
    if (!checkoutItems || checkoutItems.length === 0) return null;

    try {
      const firstItem = checkoutItems[0];
      const { data: product, error } = await supabase
        .from('products')
        .select('seller_id')
        .eq('id', firstItem.productId)
        .maybeSingle();

      if (error || !product?.seller_id) {
        console.warn('Produto não encontrado para buscar seller_id:', firstItem.productId);
        return null;
      }

      return product.seller_id; // já é seller_profiles.id
    } catch (error) {
      console.warn('Erro ao buscar seller_id do carrinho:', error);
      return null;
    }
  }, [checkoutItems]);

  const setAddress = useCallback(async (addressId: string) => {
    setState(prev => ({
      ...prev,
      selectedAddressId: addressId,
      selectedShippingId: null,
      shippingCost: 0,
    }));

    // Trackear checkout_step (address)
    try {
      const sellerId = await getSellerIdFromCart();
      trackEvent({
        event_type: 'checkout_step',
        seller_id: sellerId || undefined,
        event_data: {
          step_name: 'address',
          step_number: 1,
          cart_value: totalPrice,
          items_count: totalItems
        }
      });
      console.log('✅ [CheckoutContext] checkout_step (address) trackeado');
    } catch (error) {
      console.error('❌ Erro ao trackear checkout_step:', error);
    }
  }, [trackEvent, totalPrice, totalItems, getSellerIdFromCart]);

  const setShipping = useCallback(async (shippingId: string, cost: number, name?: string, estimatedDays?: number) => {
    setState(prev => ({
      ...prev,
      selectedShippingId: shippingId,
      selectedShippingName: name ?? null,
      shippingCost: cost,
      shippingEstimatedDays: estimatedDays ?? null,
      // Se tem cupom free_shipping ativo, atualizar desconto para novo valor do frete (respeitando teto)
      discountAmount: prev.couponDiscountType === 'free_shipping'
        ? (prev.maxDiscountAmount !== null ? Math.min(cost, prev.maxDiscountAmount) : cost)
        : prev.discountAmount,
    }));

    // Trackear checkout_step (shipping)
    try {
      const sellerId = await getSellerIdFromCart();
      trackEvent({
        event_type: 'checkout_step',
        seller_id: sellerId || undefined,
        event_data: {
          step_name: 'shipping',
          step_number: 1,
          cart_value: totalPrice,
          items_count: totalItems,
          shipping_cost: cost
        }
      });
      console.log('✅ [CheckoutContext] checkout_step (shipping) trackeado');
    } catch (error) {
      console.error('❌ Erro ao trackear checkout_step:', error);
    }
  }, [trackEvent, totalPrice, totalItems, getSellerIdFromCart]);

  const applyCoupon = useCallback(async (code: string, discount: number, subsidyType: 'seller' | 'platform', extra?: {
    source?: 'coupon' | 'campaign';
    discountType?: 'percentage' | 'fixed' | 'free_shipping';
    campaignId?: string;
    couponCodeId?: string;
    maxDiscountAmount?: number | null;
  }) => {
    setState(prev => {
      // Para free_shipping, o desconto é igual ao custo do frete (respeitando teto máximo)
      const maxCap = extra?.maxDiscountAmount ?? null;
      let effectiveDiscount = extra?.discountType === 'free_shipping' ? prev.shippingCost : discount;
      if (extra?.discountType === 'free_shipping' && maxCap !== null) {
        effectiveDiscount = Math.min(effectiveDiscount, maxCap);
      }
      return {
        ...prev,
        couponCode: code,
        couponSubsidyType: subsidyType,
        discountAmount: effectiveDiscount,
        couponSource: extra?.source ?? null,
        couponDiscountType: extra?.discountType ?? null,
        campaignId: extra?.campaignId ?? null,
        couponCodeId: extra?.couponCodeId ?? null,
        maxDiscountAmount: maxCap,
      };
    });

    // Trackear coupon_applied (ler estado atualizado para pegar effectiveDiscount)
    try {
      const sellerId = await getSellerIdFromCart();
      const trackedDiscount = extra?.discountType === 'free_shipping'
        ? (extra?.maxDiscountAmount != null ? Math.min(state.shippingCost, extra.maxDiscountAmount) : state.shippingCost)
        : discount;
      trackEvent({
        event_type: 'coupon_applied',
        seller_id: sellerId || undefined,
        event_data: {
          coupon_code: code,
          discount_amount: trackedDiscount,
          cart_value: totalPrice,
          cart_value_after_discount: totalPrice - trackedDiscount
        }
      });
      console.log('✅ [CheckoutContext] coupon_applied trackeado:', code);
    } catch (error) {
      console.error('❌ Erro ao trackear coupon_applied:', error);
    }
  }, [trackEvent, totalPrice, getSellerIdFromCart, state.shippingCost]);

  const removeCoupon = useCallback(async () => {
    const couponCodeToTrack = state.couponCode;
    
    setState(prev => ({
      ...prev,
      couponCode: null,
      couponSubsidyType: null,
      discountAmount: 0,
      couponSource: null,
      couponDiscountType: null,
      campaignId: null,
      couponCodeId: null,
      maxDiscountAmount: null,
    }));

    // Trackear coupon_removed
    if (couponCodeToTrack) {
      try {
        const sellerId = await getSellerIdFromCart();
        trackEvent({
          event_type: 'coupon_removed',
          seller_id: sellerId || undefined,
          event_data: {
            coupon_code: couponCodeToTrack,
            reason: 'user_action',
            cart_value: totalPrice
          }
        });
        console.log('✅ [CheckoutContext] coupon_removed trackeado:', couponCodeToTrack);
      } catch (error) {
        console.error('❌ Erro ao trackear coupon_removed:', error);
      }
    }
  }, [trackEvent, state.couponCode, totalPrice, getSellerIdFromCart]);

  const isStep1Valid = useCallback((): boolean => {
    return !!(
      state.selectedAddressId &&
      state.selectedShippingId &&
      state.shippingCost >= 0  // aceita 0 para frete grátis
    );
  }, [state.selectedAddressId, state.selectedShippingId, state.shippingCost]);

  return (
    <CheckoutContext.Provider
      value={{
        state,
        setAddress,
        setShipping,
        applyCoupon,
        removeCoupon,
        isStep1Valid,
      }}
    >
      {children}
    </CheckoutContext.Provider>
  );
};

export const useCheckoutContext = () => {
  const context = useContext(CheckoutContext);
  if (context === undefined) {
    throw new Error('useCheckoutContext must be used within a CheckoutProvider');
  }
  return context;
};

