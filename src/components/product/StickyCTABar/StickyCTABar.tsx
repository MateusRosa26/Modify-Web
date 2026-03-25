import React, { useMemo } from 'react';
import { formatCurrency } from '@utils/formatters';
import './StickyCTABar.css';

export interface StickyCTABarProps {
  price: number;
  originalPrice?: number;
  onAddToCart: () => void;
  disabled?: boolean;
  disabledMessage?: string;
  className?: string;
  productName?: string;
  selectedSize?: string;
  selectedColor?: string;
}

export const StickyCTABar: React.FC<StickyCTABarProps> = React.memo(({
  price,
  originalPrice,
  onAddToCart,
  disabled = false,
  disabledMessage,
  className = '',
  productName,
  selectedSize,
  selectedColor,
}) => {
  const hasDiscount = useMemo(
    () => originalPrice && originalPrice > price,
    [originalPrice, price]
  );

  return (
    <div className={`sticky-cta-bar ${className}`}>
      <div className="sticky-cta-content">
        {productName && (
          <div className="sticky-cta-info">
            <span className="sticky-cta-name">
              {productName}
            </span>
            {(selectedColor || selectedSize) && (
              <span className="sticky-cta-variant">
                {[selectedColor, selectedSize].filter(Boolean).join(' · ')}
              </span>
            )}
          </div>
        )}
        <div className="sticky-cta-price">
          {hasDiscount && originalPrice ? (
            <>
              <span className="sticky-cta-original-price">{formatCurrency(originalPrice)}</span>
              <span className="sticky-cta-current-price price-discounted">{formatCurrency(price)}</span>
            </>
          ) : (
            <span className="sticky-cta-current-price">{formatCurrency(price)}</span>
          )}
        </div>
        
        <button
          className={`sticky-cta-button ${disabled ? 'disabled' : ''}`}
          onClick={onAddToCart}
          disabled={disabled}
          aria-label={disabled ? disabledMessage || 'Selecione um tamanho' : 'Adicionar ao carrinho'}
          type="button"
        >
          {disabled ? (
            <span className="sticky-cta-button-text">{disabledMessage || 'Selecione um tamanho'}</span>
          ) : (
            <>
              <span className="sticky-cta-button-icon">🛒</span>
              <span className="sticky-cta-button-text">Adicionar ao Carrinho</span>
            </>
          )}
        </button>
      </div>
    </div>
  );
});

StickyCTABar.displayName = 'StickyCTABar';
