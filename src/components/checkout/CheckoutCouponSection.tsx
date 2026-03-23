import React, { useState } from 'react';
import s from './CheckoutCouponSection.module.css';

interface CheckoutCouponSectionProps {
  appliedCoupon: string | null;
  discountAmount: number;
  onCouponApply: (code: string) => Promise<void>;
  onCouponRemove: () => void;
}

export const CheckoutCouponSection: React.FC<CheckoutCouponSectionProps> = ({
  appliedCoupon,
  discountAmount,
  onCouponApply,
  onCouponRemove,
}) => {
  const [couponCode, setCouponCode] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleApply = async () => {
    if (!couponCode.trim()) {
      setError('Por favor, insira um código de cupom');
      return;
    }

    setIsLoading(true);
    setError(null);

    try {
      await onCouponApply(couponCode.trim().toUpperCase());
      setCouponCode('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erro ao aplicar cupom');
    } finally {
      setIsLoading(false);
    }
  };

  if (appliedCoupon) {
    return (
      <div className={s['checkout-coupon-section']}>
        <h3 className={s['section-title']}>Cupom de Desconto</h3>
        <div className={s['coupon-applied']}>
          <div className={s['coupon-info']}>
            <span className={s['coupon-code']}>{appliedCoupon}</span>
            <span className={s['coupon-discount']}>
              Desconto: R$ {discountAmount.toFixed(2).replace('.', ',')}
            </span>
          </div>
          <button
            className={s['btn-remove-coupon']}
            onClick={onCouponRemove}
          >
            Remover
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className={s['checkout-coupon-section']}>
      <h3 className={s['section-title']}>Cupom de Desconto</h3>
      <div className={s['coupon-input-group']}>
        <input
          type="text"
          placeholder="Digite o código do cupom"
          value={couponCode}
          onChange={(e) => {
            setCouponCode(e.target.value);
            setError(null);
          }}
          onKeyPress={(e) => {
            if (e.key === 'Enter') {
              handleApply();
            }
          }}
          className={s['coupon-input']}
          disabled={isLoading}
        />
        <button
          className={s['btn-apply-coupon']}
          onClick={handleApply}
          disabled={isLoading || !couponCode.trim()}
        >
          {isLoading ? 'Aplicando...' : 'Aplicar'}
        </button>
      </div>
      {error && (
        <p className={s['coupon-error']}>{error}</p>
      )}
    </div>
  );
};

