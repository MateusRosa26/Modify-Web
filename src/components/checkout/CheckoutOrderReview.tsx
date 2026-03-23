import React from 'react';
import { useCart } from '@contexts/CartContext';
import { formatCurrency } from '@utils/formatters';
import { getColorDisplayName } from '@lib/colors';
import { useStockValidation } from '@hooks/checkout/useStockValidation';
import s from './CheckoutOrderReview.module.css';

export const CheckoutOrderReview: React.FC = () => {
  const { checkoutItems: cartItems, updateQuantity, removeFromCart } = useCart();
  const { validationResult, isValidating } = useStockValidation(cartItems);

  const handleQuantityChange = (itemId: string, newQuantity: number) => {
    if (newQuantity < 1) return;
    updateQuantity(itemId, newQuantity);
  };

  const handleRemove = (itemId: string) => {
    if (window.confirm('Deseja remover este item do carrinho?')) {
      removeFromCart(itemId);
    }
  };

  if (cartItems.length === 0) {
    return (
      <div className={s['checkout-order-review-empty']}>
        <p>Seu carrinho está vazio.</p>
      </div>
    );
  }

  return (
    <div className={s['checkout-order-review']}>
      <h3 className={s['section-title']}>Revisão do Pedido</h3>

      {isValidating && (
        <div className={s['validation-loading']}>
          <p>Verificando estoque...</p>
        </div>
      )}

      {!validationResult.isValid && validationResult.errors.length > 0 && (
        <div className={s['stock-errors']}>
          <h4>⚠️ Problemas com o estoque:</h4>
          <ul>
            {validationResult.errors.map((error, index) => (
              <li key={index}>
                <strong>{error.productName}:</strong> {error.message}
              </li>
            ))}
          </ul>
        </div>
      )}

      <div className={s['order-items-list']}>
        {cartItems.map((item) => {
          const itemError = validationResult.errors.find(e => e.itemId === item.id);

          return (
            <div key={item.id} className={`${s['order-item']} ${itemError ? s['has-error'] : ''}`}>
              <div className={s['item-image']}>
                <img src={item.image} alt={item.name} />
              </div>

              <div className={s['item-info']}>
                <h4 className={s['item-name']}>{item.name}</h4>
                <p className={s['item-seller']}>Loja: {item.sellerName}</p>
                <p className={s['item-variant']}>
                  {getColorDisplayName(item.color.name)} / {item.size}
                </p>
                {itemError && (
                  <p className={s['item-error']}>{itemError.message}</p>
                )}
              </div>

              <div className={s['item-quantity']}>
                <label>Quantidade:</label>
                <div className={s['quantity-controls']}>
                  <button
                    onClick={() => handleQuantityChange(item.id, item.quantity - 1)}
                    disabled={item.quantity <= 1}
                  >
                    -
                  </button>
                  <span>{item.quantity}</span>
                  <button
                    onClick={() => handleQuantityChange(item.id, item.quantity + 1)}
                  >
                    +
                  </button>
                </div>
              </div>

              <div className={s['item-price']}>
                <span className={s['price-label']}>Preço:</span>
                <span className={s['price-value']}>
                  {formatCurrency(item.price * item.quantity)}
                </span>
              </div>

              <button
                className={s['item-remove']}
                onClick={() => handleRemove(item.id)}
                aria-label="Remover item"
              >
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <path d="M3 6h18m-2 0v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"></path>
                </svg>
              </button>
            </div>
          );
        })}
      </div>
    </div>
  );
};

