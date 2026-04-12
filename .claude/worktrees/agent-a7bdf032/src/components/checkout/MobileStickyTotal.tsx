import React from 'react';
import { useCart } from '@contexts/CartContext';
import { useCheckoutContext } from '@contexts/CheckoutContext';
import { formatCurrency } from '@utils/formatters';

export const MobileStickyTotal: React.FC = () => {
  const { checkoutTotalPrice: totalPrice } = useCart();
  const { state } = useCheckoutContext();
  const total = totalPrice + state.shippingCost - state.discountAmount;

  return (
    <div className="ct-mobile-sticky" aria-label="Resumo do pedido">
      <div className="ct-mobile-sticky__total">
        <span className="ct-mobile-sticky__label">Total</span>
        <span className="ct-mobile-sticky__value">{formatCurrency(total)}</span>
      </div>
    </div>
  );
};
