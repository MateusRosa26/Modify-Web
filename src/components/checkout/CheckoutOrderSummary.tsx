import React from 'react';
import { useCart } from '@contexts/CartContext';
import { useCheckoutContext } from '@contexts/CheckoutContext';
import { formatCurrency } from '@utils/formatters';
import './CheckoutOrderSummary.css';

export const CheckoutOrderSummary: React.FC = () => {
  const { state } = useCheckoutContext();
  const { checkoutItems: cartItems, checkoutTotalPrice: totalPrice } = useCart();

  const subtotal = totalPrice;
  const total = subtotal + state.shippingCost - state.discountAmount;

  return (
    <div className="checkout-order-summary">
      <h3 className="summary-title">Resumo do Pedido</h3>

      <div className="summary-items">
        <div className="summary-item">
          <span>Itens ({cartItems.length})</span>
          <span>{formatCurrency(subtotal)}</span>
        </div>

        {state.selectedShippingId && state.shippingCost === 0 && (
          <div className="summary-item summary-item-free-shipping">
            <span>Frete</span>
            <span className="summary-free-label">Grátis</span>
          </div>
        )}
        {state.shippingCost > 0 && (
          <div className="summary-item">
            <span>Frete</span>
            <span>{formatCurrency(state.shippingCost)}</span>
          </div>
        )}

        {state.discountAmount > 0 && (
          <div className="summary-item discount">
            <span>
              Desconto {state.couponCode && `(${state.couponCode})`}
            </span>
            <span>-{formatCurrency(state.discountAmount)}</span>
          </div>
        )}
      </div>

      <div className="summary-divider"></div>

      <div className="summary-total">
        <span className="total-label">Total</span>
        <span className="total-value">{formatCurrency(total)}</span>
      </div>
    </div>
  );
};

