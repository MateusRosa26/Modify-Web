import React from 'react';
import { useCart } from '@contexts/CartContext';
import { formatCurrency } from '@utils/formatters';
import { getColorDisplayName } from '@lib/colors';
import { useStockValidation } from '@hooks/checkout/useStockValidation';
import './CheckoutOrderReview.css';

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
      <div className="checkout-order-review-empty">
        <p>Seu carrinho está vazio.</p>
      </div>
    );
  }

  return (
    <div className="checkout-order-review">
      <h3 className="section-title">Revisão do Pedido</h3>
      
      {isValidating && (
        <div className="validation-loading">
          <p>Verificando estoque...</p>
        </div>
      )}

      {!validationResult.isValid && validationResult.errors.length > 0 && (
        <div className="stock-errors">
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

      <div className="order-items-list">
        {cartItems.map((item) => {
          const itemError = validationResult.errors.find(e => e.itemId === item.id);
          
          return (
            <div key={item.id} className={`order-item ${itemError ? 'has-error' : ''}`}>
              <div className="item-image">
                <img src={item.image} alt={item.name} />
              </div>
              
              <div className="item-info">
                <h4 className="item-name">{item.name}</h4>
                <p className="item-seller">Loja: {item.sellerName}</p>
                <p className="item-variant">
                  {getColorDisplayName(item.color.name)} / {item.size}
                </p>
                {itemError && (
                  <p className="item-error">{itemError.message}</p>
                )}
              </div>

              <div className="item-quantity">
                <label>Quantidade:</label>
                <div className="quantity-controls">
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

              <div className="item-price">
                <span className="price-label">Preço:</span>
                <span className="price-value">
                  {formatCurrency(item.price * item.quantity)}
                </span>
              </div>

              <button
                className="item-remove"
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

