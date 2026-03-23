import React, { useMemo } from 'react';
import { formatCurrency } from '@utils/formatters';
import s from './StickyCTABar.module.css';

export interface StickyCTABarProps {
  price: number;
  originalPrice?: number;
  onAddToCart: () => void;
  disabled?: boolean;
  disabledMessage?: string;
  className?: string;
}

export const StickyCTABar: React.FC<StickyCTABarProps> = React.memo(({
  price,
  originalPrice,
  onAddToCart,
  disabled = false,
  disabledMessage,
  className = ''
}) => {
  const hasDiscount = useMemo(
    () => originalPrice && originalPrice > price,
    [originalPrice, price]
  );

  return (
    <div className={`${s['sticky-cta-bar']} ${className}`}>
      <div className={s['sticky-cta-content']}>
        <div className={s['sticky-cta-price']}>
          {hasDiscount && originalPrice ? (
            <>
              <span className={s['sticky-cta-original-price']}>{formatCurrency(originalPrice)}</span>
              <span className={`${s['sticky-cta-current-price']} ${s['price-discounted']}`}>{formatCurrency(price)}</span>
            </>
          ) : (
            <span className={s['sticky-cta-current-price']}>{formatCurrency(price)}</span>
          )}
        </div>

        <button
          className={`${s['sticky-cta-button']} ${disabled ? s.disabled : ''}`}
          onClick={onAddToCart}
          disabled={disabled}
          aria-label={disabled ? disabledMessage || 'Selecione um tamanho' : 'Adicionar ao carrinho'}
          type="button"
        >
          {disabled ? (
            <span className={s['sticky-cta-button-text']}>{disabledMessage || 'Selecione um tamanho'}</span>
          ) : (
            <>
              <span className={s['sticky-cta-button-icon']}>🛒</span>
              <span className={s['sticky-cta-button-text']}>Adicionar ao Carrinho</span>
            </>
          )}
        </button>
      </div>
    </div>
  );
});

StickyCTABar.displayName = 'StickyCTABar';
