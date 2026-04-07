import React from 'react';
import { useCart } from '@contexts/CartContext';
import { useCheckoutContext } from '@contexts/CheckoutContext';
import { formatCurrency } from '@utils/formatters';
import s from './CheckoutOrderSummary.module.css';

export const CheckoutOrderSummary: React.FC = () => {
  const { state } = useCheckoutContext();
  const { checkoutItems: cartItems, checkoutTotalPrice: totalPrice } = useCart();

  const subtotal = totalPrice;
  const total = subtotal + state.shippingCost - state.discountAmount;

  return (
    <div className={s['checkout-order-summary']}>
      <h3 className={s['summary-title']}>Resumo do Pedido</h3>

      <div className={s['summary-items']}>
        <div className={s['summary-item']}>
          <span>Itens ({cartItems.length})</span>
          <span>{formatCurrency(subtotal)}</span>
        </div>

        {state.selectedShippingId && state.shippingCost === 0 && (
          <div className={`${s['summary-item']} ${s['summary-item-free-shipping']}`}>
            <span>Frete</span>
            <span className={s['summary-free-label']}>Grátis</span>
          </div>
        )}
        {state.shippingCost > 0 && (
          <div className={s['summary-item']}>
            <span>Frete</span>
            <span>{formatCurrency(state.shippingCost)}</span>
          </div>
        )}

        {state.discountAmount > 0 && (
          <div className={`${s['summary-item']} ${s['discount']}`}>
            <span>
              {state.couponDiscountType === 'free_shipping' ? 'Frete Grátis' : 'Desconto'} {state.couponCode && `(${state.couponCode})`}
            </span>
            <span>-{formatCurrency(state.discountAmount)}</span>
          </div>
        )}
      </div>

      <div className={s['summary-divider']}></div>

      <div className={s['summary-total']}>
        <span className={s['total-label']}>Total</span>
        <span className={s['total-value']}>{formatCurrency(total)}</span>
      </div>
    </div>
  );
};
