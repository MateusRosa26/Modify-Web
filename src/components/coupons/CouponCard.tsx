import React, { useState, useCallback } from 'react';
import { FiCopy, FiCheck, FiShoppingCart } from 'react-icons/fi';
import type { PublicCoupon } from '@hooks/coupons/use-public-coupons';
import { formatCurrency } from '@utils/formatters';
import s from './CouponCard.module.css';

export const PENDING_COUPON_KEY = 'pending_coupon_code';

/** Save coupon code to localStorage so CheckoutCouponSection auto-applies it */
export function savePendingCoupon(code: string): void {
  try {
    localStorage.setItem(PENDING_COUPON_KEY, code.toUpperCase());
  } catch {
    // storage full or blocked
  }
}

interface CouponCardProps {
  coupon: PublicCoupon;
  onApply?: (code: string) => void;
  compact?: boolean;
}

function formatDiscount(coupon: PublicCoupon): string {
  if (coupon.discount_type === 'free_shipping') {
    return 'FRETE GRÁTIS';
  }
  if (coupon.discount_type === 'percentage') {
    return `${coupon.discount_value}% OFF`;
  }
  return `${formatCurrency(coupon.discount_value)} OFF`;
}

function formatMaxDiscount(coupon: PublicCoupon): string | null {
  if (!coupon.max_discount_amount) return null;
  if (coupon.discount_type === 'fixed') return null;
  if (coupon.discount_type === 'free_shipping') {
    return `Frete grátis até ${formatCurrency(coupon.max_discount_amount)}`;
  }
  return `Desconto de até ${formatCurrency(coupon.max_discount_amount)}`;
}

function formatValidity(validUntil: string | null): string | null {
  if (!validUntil) return null;
  const date = new Date(validUntil);
  return `Válido até ${date.toLocaleDateString('pt-BR')}`;
}

function formatMinPurchase(min: number | null): string | null {
  if (!min || min <= 0) return null;
  return `Compra mín. ${formatCurrency(min)}`;
}

export const CouponCard: React.FC<CouponCardProps> = ({ coupon, onApply, compact = false }) => {
  const [copied, setCopied] = useState(false);
  const [applied, setApplied] = useState(false);

  const handleCopy = useCallback(async () => {
    try {
      await navigator.clipboard.writeText(coupon.code);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // fallback silencioso
    }
  }, [coupon.code]);

  const handleApply = useCallback(() => {
    if (onApply) {
      onApply(coupon.code);
    } else {
      savePendingCoupon(coupon.code);
    }
    setApplied(true);
    setTimeout(() => setApplied(false), 3000);
  }, [coupon.code, onApply]);

  const discount = formatDiscount(coupon);
  const maxDiscount = formatMaxDiscount(coupon);
  const validity = formatValidity(coupon.valid_until);
  const minPurchase = formatMinPurchase(coupon.min_purchase_amount);

  if (compact) {
    return (
      <div className={s.cardCompact}>
        <div className={s.compactMain}>
          <div className={s.compactLeft}>
            <span className={s.discountBadge}>{discount}</span>
            <span className={s.codeText}>{coupon.code}</span>
          </div>
          <div className={s.compactActions}>
            <button className={s.btnCopy} onClick={handleCopy} title="Copiar código">
              {copied ? <FiCheck size={14} /> : <FiCopy size={14} />}
            </button>
            <button className={`${s.btnApply}${applied ? ` ${s.btnApplied}` : ''}`} onClick={handleApply} title="Aplicar cupom" disabled={applied} data-cta-id="checkout-coupon-apply">
              {applied ? <><FiCheck size={14} /> <span>Salvo</span></> : <><FiShoppingCart size={14} /> <span>Aplicar</span></>}
            </button>
          </div>
        </div>
        {(maxDiscount || minPurchase) && (
          <div className={s.compactConditions}>
            {maxDiscount && <span className={s.conditionText}>{maxDiscount}</span>}
            {minPurchase && <span className={s.conditionText}>{minPurchase}</span>}
          </div>
        )}
      </div>
    );
  }

  return (
    <div className={s.card}>
      <div className={s.discountSection}>
        <span className={s.discountValue}>{discount}</span>
      </div>
      <div className={s.infoSection}>
        <div className={s.codeRow}>
          <code className={s.code}>{coupon.code}</code>
          <button className={s.btnCopy} onClick={handleCopy} title="Copiar código">
            {copied ? <><FiCheck size={14} /> Copiado</> : <><FiCopy size={14} /> Copiar</>}
          </button>
        </div>
        <div className={s.conditions}>
          {maxDiscount && <span className={s.condition}>{maxDiscount}</span>}
          {minPurchase && <span className={s.condition}>{minPurchase}</span>}
          {validity && <span className={s.condition}>{validity}</span>}
        </div>
      </div>
      <button className={`${s.btnApplyFull}${applied ? ` ${s.btnAppliedFull}` : ''}`} onClick={handleApply} disabled={applied}>
        {applied ? <><FiCheck size={16} /> Cupom será aplicado no checkout</> : <><FiShoppingCart size={16} /> Aplicar no carrinho</>}
      </button>
    </div>
  );
};
