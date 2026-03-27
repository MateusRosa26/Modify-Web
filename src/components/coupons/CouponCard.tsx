import React, { useState, useCallback } from 'react';
import { FiCopy, FiCheck, FiShoppingCart } from 'react-icons/fi';
import type { PublicCoupon } from '@hooks/coupons/use-public-coupons';
import { formatCurrency } from '@utils/formatters';
import s from './CouponCard.module.css';

interface CouponCardProps {
  coupon: PublicCoupon;
  onApply?: (code: string) => void;
  compact?: boolean;
}

function formatDiscount(coupon: PublicCoupon): string {
  if (coupon.discount_type === 'percentage') {
    const pct = `${coupon.discount_value}% OFF`;
    if (coupon.max_discount_amount) {
      return `${pct} (max ${formatCurrency(coupon.max_discount_amount)})`;
    }
    return pct;
  }
  return `${formatCurrency(coupon.discount_value)} OFF`;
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

  const handleCopy = useCallback(async () => {
    try {
      await navigator.clipboard.writeText(coupon.code);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // fallback silencioso
    }
  }, [coupon.code]);

  const discount = formatDiscount(coupon);
  const validity = formatValidity(coupon.valid_until);
  const minPurchase = formatMinPurchase(coupon.min_purchase_amount);

  if (compact) {
    return (
      <div className={s.cardCompact}>
        <div className={s.compactLeft}>
          <span className={s.discountBadge}>{discount}</span>
          <span className={s.codeText}>{coupon.code}</span>
          {minPurchase && <span className={s.conditionText}>{minPurchase}</span>}
        </div>
        <div className={s.compactActions}>
          <button className={s.btnCopy} onClick={handleCopy} title="Copiar código">
            {copied ? <FiCheck size={14} /> : <FiCopy size={14} />}
          </button>
          {onApply && (
            <button className={s.btnApply} onClick={() => onApply(coupon.code)} title="Aplicar cupom">
              <FiShoppingCart size={14} />
              <span>Aplicar</span>
            </button>
          )}
        </div>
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
          {minPurchase && <span className={s.condition}>{minPurchase}</span>}
          {validity && <span className={s.condition}>{validity}</span>}
        </div>
      </div>
      {onApply && (
        <button className={s.btnApplyFull} onClick={() => onApply(coupon.code)}>
          <FiShoppingCart size={16} />
          Aplicar no carrinho
        </button>
      )}
    </div>
  );
};
