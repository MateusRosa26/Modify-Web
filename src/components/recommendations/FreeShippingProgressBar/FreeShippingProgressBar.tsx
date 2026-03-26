import React from 'react';
import { formatCurrency } from '@utils/formatters';
import s from './FreeShippingProgressBar.module.css';

const FREE_SHIPPING_THRESHOLD = 400;

interface FreeShippingProgressBarProps {
  totalPrice: number;
}

export const FreeShippingProgressBar: React.FC<FreeShippingProgressBarProps> = ({ totalPrice }) => {
  const progress = Math.min((totalPrice / FREE_SHIPPING_THRESHOLD) * 100, 100);
  const remaining = Math.max(FREE_SHIPPING_THRESHOLD - totalPrice, 0);
  const achieved = remaining === 0;

  return (
    <div className={`${s['free-shipping-bar']} ${achieved ? s['free-shipping-bar--achieved'] : ''}`}>
      <p className={s['free-shipping-bar__text']}>
        {achieved
          ? 'Você ganhou frete grátis! ✓'
          : `Faltam ${formatCurrency(remaining)} para frete grátis`}
      </p>
      <div className={s['free-shipping-bar__track']} role="progressbar" aria-valuenow={progress} aria-valuemin={0} aria-valuemax={100}>
        <div className={s['free-shipping-bar__fill']} style={{ width: `${progress}%` }} />
      </div>
    </div>
  );
};
