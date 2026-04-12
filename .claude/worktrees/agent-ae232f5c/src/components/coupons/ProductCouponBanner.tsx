import React, { useState, useCallback } from 'react';
import { FiTag, FiChevronDown, FiChevronUp } from 'react-icons/fi';
import { CouponCard } from './CouponCard';
import { usePublicCoupons } from '@hooks/coupons/use-public-coupons';
import './ProductCouponBanner.css';

interface ProductCouponBannerProps {
  sellerId: string;
  productId: string;
  onApply?: (code: string) => void;
}

export const ProductCouponBanner: React.FC<ProductCouponBannerProps> = ({
  sellerId,
  productId,
  onApply,
}) => {
  const { coupons } = usePublicCoupons(sellerId, productId);
  const [expanded, setExpanded] = useState(false);

  const toggle = useCallback(() => setExpanded(prev => !prev), []);

  if (coupons.length === 0) return null;

  return (
    <div className="product-coupons-banner">
      <button
        className="product-coupons-toggle"
        onClick={toggle}
        aria-expanded={expanded}
      >
        <FiTag size={14} className="product-coupons-icon" />
        <span className="product-coupons-summary">
          {coupons.length === 1
            ? '1 cupom disponível para este produto'
            : `${coupons.length} cupons disponíveis para este produto`}
        </span>
        {expanded ? <FiChevronUp size={16} /> : <FiChevronDown size={16} />}
      </button>
      {expanded && (
        <div className="product-coupons-list">
          {coupons.map(coupon => (
            <CouponCard key={coupon.id} coupon={coupon} onApply={onApply} compact />
          ))}
        </div>
      )}
    </div>
  );
};
