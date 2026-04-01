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
  referralCode: string | null;
  referralAffiliateId: string | null;
  referralDiscountAmount: number;
}

interface CheckoutContextType {
  state: CheckoutState;
  setAddress: (addressId: string) => void;
  setShipping: (shippingId: string, cost: number, name?: string, estimatedDays?: number) => void;
  applyCoupon: (code: string, discount: number, subsidyType: 'seller' | 'platform') => void;
  removeCoupon: () => void;
  applyReferral: (code: string, discount: number, affiliateId: string) => void;
  removeReferral: () => void;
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
    referralCode: null,
    referralAffiliateId: null,
    referralDiscountAmount: 0,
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

      if (error || !product || !product.seller_id) {
        console.warn('⚠️ Produto não encontrado para buscar seller_id:', firstItem.productId);
        return null;
      }

      // Buscar user_id do seller_profile
      const { data: sellerProfile, error: sellerError } = await supabase
        .from('seller_profiles')
        .select('user_id')
        .eq('id', product.seller_id)
        .maybeSingle();

      if (sellerError || !sellerProfile) {
        console.warn('⚠️ Seller profile não encontrado:', product.seller_id);
        return null;
      }

      return sellerProfile.user_id;
    } catch (error) {
      console.warn('⚠️ Erro ao buscar seller_id do carrinho:', error);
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

  const applyCoupon = useCallback(async (code: string, discount: number, subsidyType: 'seller' | 'platform') => {
    setState(prev => ({
      ...prev,
      couponCode: code,
      couponSubsidyType: subsidyType,
      discountAmount: discount,
      referralCode: null,
      referralAffiliateId: null,
      referralDiscountAmount: 0,
    }));

    // Trackear coupon_applied
    try {
      const sellerId = await getSellerIdFromCart();
      trackEvent({
        event_type: 'coupon_applied',
        seller_id: sellerId || undefined,
        event_data: {
          coupon_code: code,
          discount_amount: discount,
          cart_value: totalPrice,
          cart_value_after_discount: totalPrice - discount
        }
      });
      console.log('✅ [CheckoutContext] coupon_applied trackeado:', code);
    } catch (error) {
      console.error('❌ Erro ao trackear coupon_applied:', error);
    }
  }, [trackEvent, totalPrice, getSellerIdFromCart]);

  const removeCoupon = useCallback(async () => {
    const couponCodeToTrack = state.couponCode;
    
    setState(prev => ({
      ...prev,
      couponCode: null,
      couponSubsidyType: null,
      discountAmount: 0,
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

  const applyReferral = useCallback(async (code: string, discount: number, affiliateId: string) => {
    setState(prev => ({
      ...prev,
      // Clear coupon — mutually exclusive
      couponCode: null,
      couponSubsidyType: null,
      // Set referral
      referralCode: code,
      referralAffiliateId: affiliateId,
      referralDiscountAmount: discount,
      discountAmount: discount,
    }));

    try {
      const sellerId = await getSellerIdFromCart();
      trackEvent({
        event_type: 'referral_applied',
        seller_id: sellerId || undefined,
        event_data: {
          referral_code: code,
          discount_amount: discount,
          cart_value: totalPrice,
          cart_value_after_discount: totalPrice - discount
        }
      });
    } catch (error) {
      console.error('❌ Erro ao trackear referral_applied:', error);
    }
  }, [trackEvent, totalPrice, getSellerIdFromCart]);

  const removeReferral = useCallback(async () => {
    const codeToTrack = state.referralCode;

    setState(prev => ({
      ...prev,
      referralCode: null,
      referralAffiliateId: null,
      referralDiscountAmount: 0,
      discountAmount: 0,
    }));

    if (codeToTrack) {
      try {
        const sellerId = await getSellerIdFromCart();
        trackEvent({
          event_type: 'referral_removed',
          seller_id: sellerId || undefined,
          event_data: {
            referral_code: codeToTrack,
            reason: 'user_action',
            cart_value: totalPrice
          }
        });
      } catch (error) {
        console.error('❌ Erro ao trackear referral_removed:', error);
      }
    }
  }, [trackEvent, state.referralCode, totalPrice, getSellerIdFromCart]);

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
        applyReferral,
        removeReferral,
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

