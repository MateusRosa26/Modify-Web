import { useState, useCallback } from 'react';

export interface CheckoutState {
  selectedAddressId: string | null;
  selectedShippingId: string | null;
  shippingCost: number;
  couponCode: string | null;
  couponSubsidyType: 'seller' | 'platform' | null;
  discountAmount: number;
}

export const useCheckoutState = () => {
  const [state, setState] = useState<CheckoutState>({
    selectedAddressId: null,
    selectedShippingId: null,
    shippingCost: 0,
    couponCode: null,
    couponSubsidyType: null,
    discountAmount: 0,
  });

  const setAddress = useCallback((addressId: string) => {
    setState(prev => ({
      ...prev,
      selectedAddressId: addressId,
      // Reset shipping when address changes
      selectedShippingId: null,
      shippingCost: 0,
    }));
  }, []);

  const setShipping = useCallback((shippingId: string, cost: number) => {
    setState(prev => ({
      ...prev,
      selectedShippingId: shippingId,
      shippingCost: cost,
    }));
  }, []);

  const applyCoupon = useCallback((code: string, discount: number, subsidyType: 'seller' | 'platform') => {
    setState(prev => ({
      ...prev,
      couponCode: code,
      couponSubsidyType: subsidyType,
      discountAmount: discount,
    }));
  }, []);

  const removeCoupon = useCallback(() => {
    setState(prev => ({
      ...prev,
      couponCode: null,
      couponSubsidyType: null,
      discountAmount: 0,
    }));
  }, []);

  const isStep1Valid = useCallback((): boolean => {
    return !!(
      state.selectedAddressId &&
      state.selectedShippingId &&
      state.shippingCost > 0
    );
  }, [state.selectedAddressId, state.selectedShippingId, state.shippingCost]);

  return {
    state,
    setAddress,
    setShipping,
    applyCoupon,
    removeCoupon,
    isStep1Valid,
  };
};

