import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useCart } from '@contexts/CartContext';
import { useAuth } from '@hooks/auth';
import { formatCurrency } from '@utils/formatters';
import { ROUTES } from '@constants/routes';
import './CartDrawer.css';

export const CartDrawer: React.FC = () => {
  const { 
    cartItems, 
    isCartOpen, 
    setIsCartOpen, 
    removeFromCart, 
    updateQuantity, 
    totalPrice, 
    totalItems 
  } = useCart();
  const { user } = useAuth();
  const navigate = useNavigate();

  const [editingQuantityId, setEditingQuantityId] = useState<string | null>(null);
  const [editingQuantityValue, setEditingQuantityValue] = useState<string>('');

  const handleQuantityFocus = (itemId: string, currentQty: number) => {
    setEditingQuantityId(itemId);
    setEditingQuantityValue(String(currentQty));
  };

  const handleQuantityBlur = (itemId: string) => {
    if (editingQuantityId !== itemId) return;
    const num = parseInt(editingQuantityValue, 10);
    const qty = Number.isNaN(num) || num < 1 ? 1 : Math.min(num, 999);
    updateQuantity(itemId, qty);
    setEditingQuantityId(null);
  };

  const handleQuantityKeyDown = (e: React.KeyboardEvent, _itemId: string) => {
    if (e.key === 'Enter') {
      (e.target as HTMLInputElement).blur();
    }
  };

  const handleCheckout = () => {
    if (!user) {
      // Redirecionar para login se não estiver autenticado
      navigate(ROUTES.USER_LOGIN, { 
        state: { from: ROUTES.CHECKOUT } 
      });
      setIsCartOpen(false);
      return;
    }

    // Redirecionar para checkout se estiver autenticado
    navigate(ROUTES.CHECKOUT);
    setIsCartOpen(false);
  };

  useEffect(() => {
    if (isCartOpen) {
      const prev = document.body.style.overflow;
      document.body.style.overflow = 'hidden';
      return () => {
        document.body.style.overflow = prev;
      };
    }
  }, [isCartOpen]);

  if (!isCartOpen) return null;

  return (
    <div className="cart-drawer-overlay" onMouseDown={(e) => { if (e.target === e.currentTarget) setIsCartOpen(false); }}>
      <div className="cart-drawer" onMouseDown={(e) => e.stopPropagation()}>
        <div className="cart-header">
          <h2>Seu Carrinho ({totalItems})</h2>
          <button className="close-btn" onClick={() => setIsCartOpen(false)}>×</button>
        </div>

        <div className="cart-body">
          {cartItems.length === 0 ? (
            <div className="empty-cart">
              <p>Seu carrinho está vazio.</p>
              <button className="btn-continue" onClick={() => setIsCartOpen(false)}>
                Continuar Comprando
              </button>
            </div>
          ) : (
            <div className="cart-items-list">
              {cartItems.map((item) => (
                <div key={item.id} className="cart-item">
                  <div className="item-image">
                    <img src={item.image} alt={item.name} />
                  </div>
                  <div className="item-details">
                    <div className="item-header">
                      <h3 className="item-name">{item.name}</h3>
                      <button 
                        className="remove-btn" 
                        onClick={() => removeFromCart(item.id)}
                        aria-label="Remover item"
                      >
                        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                          <path d="M3 6h18m-2 0v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"></path>
                        </svg>
                      </button>
                    </div>
                    <p className="item-variant">
                      {item.color.name} / {item.size}
                    </p>
                    <p className="item-seller">Loja: {item.sellerName}</p>
                    <div className="item-footer">
                      <div className="quantity-controls">
                        <button
                          type="button"
                          onClick={() => updateQuantity(item.id, item.quantity - 1)}
                          disabled={item.quantity <= 1}
                          aria-label="Diminuir quantidade"
                        >
                          -
                        </button>
                        <input
                          type="number"
                          min={1}
                          max={999}
                          className="quantity-input"
                          value={editingQuantityId === item.id ? editingQuantityValue : item.quantity}
                          onChange={(e) => {
                            if (editingQuantityId === item.id) {
                              setEditingQuantityValue(e.target.value);
                            }
                          }}
                          onFocus={() => handleQuantityFocus(item.id, item.quantity)}
                          onBlur={() => handleQuantityBlur(item.id)}
                          onKeyDown={(e) => handleQuantityKeyDown(e, item.id)}
                          aria-label={`Quantidade: ${item.quantity}`}
                        />
                        <button
                          type="button"
                          onClick={() => updateQuantity(item.id, item.quantity + 1)}
                          aria-label="Aumentar quantidade"
                        >
                          +
                        </button>
                      </div>
                      <span className="item-price">
                        {formatCurrency(item.price * item.quantity)}
                      </span>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {cartItems.length > 0 && (
          <div className="cart-footer">
            <div className="total-row">
              <span>Subtotal</span>
              <span className="total-amount">{formatCurrency(totalPrice)}</span>
            </div>
            <button 
              className="btn-checkout"
              onClick={handleCheckout}
            >
              FINALIZAR COMPRA
            </button>
          </div>
        )}
      </div>
    </div>
  );
};

