import React, { createContext, useContext, useState, useCallback } from 'react';

export interface CheckoutState {
  selectedAddressId: string | null;
  selectedShippingId: string | null;
  shippingCost: number;
  couponCode: string | null;
  discountAmount: number;
}

interface CheckoutContextType {
  state: CheckoutState;
  setAddress: (addressId: string) => void;
  setShipping: (shippingId: string, cost: number) => void;
  applyCoupon: (code: string, discount: number) => void;
  removeCoupon: () => void;
  isStep1Valid: () => boolean;
}

const CheckoutContext = createContext<CheckoutContextType | undefined>(undefined);

export const CheckoutProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [state, setState] = useState<CheckoutState>({
    selectedAddressId: null,
    selectedShippingId: null,
    shippingCost: 0,
    couponCode: null,
    discountAmount: 0,
  });

  const setAddress = useCallback((addressId: string) => {
    setState(prev => ({
      ...prev,
      selectedAddressId: addressId,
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

  const applyCoupon = useCallback((code: string, discount: number) => {
    setState(prev => ({
      ...prev,
      couponCode: code,
      discountAmount: discount,
    }));
  }, []);

  const removeCoupon = useCallback(() => {
    setState(prev => ({
      ...prev,
      couponCode: null,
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

