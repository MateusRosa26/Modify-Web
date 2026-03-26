import React, { useState } from 'react';
import { useRecommendedProducts } from '@hooks/product/recommended-products';
import { ProductRecommendationStrip } from '../ProductRecommendationStrip/ProductRecommendationStrip';
import type { CartItem } from '@contexts/CartContext';
import s from './CheckoutUpsellBanner.module.css';

interface CheckoutUpsellBannerProps {
  cartItems: CartItem[];
}

export const CheckoutUpsellBanner: React.FC<CheckoutUpsellBannerProps> = ({ cartItems }) => {
  const [isExpanded, setIsExpanded] = useState(false);

  const firstProductId = cartItems[0]?.productId;
  const sellerName = cartItems[0]?.sellerName;
  const excludeIds = cartItems.map((i) => i.productId);

  const { data: products = [], isLoading } = useRecommendedProducts({
    algorithm: 'same-seller-popularity',
    productId: firstProductId,
    excludeIds,
    limit: 4,
    enabled: !!firstProductId && isExpanded,
  });

  if (!firstProductId) return null;

  const label = sellerName
    ? `Aproveite o frete — veja mais de ${sellerName}`
    : 'Aproveite o frete — veja mais desta loja';

  return (
    <div className={s['checkout-upsell-banner']}>
      <button
        type="button"
        className={s['checkout-upsell-banner__toggle']}
        onClick={() => setIsExpanded((v) => !v)}
        aria-expanded={isExpanded}
      >
        <span>{label}</span>
        <svg
          className={`${s['checkout-upsell-banner__chevron']}${isExpanded ? ` ${s['checkout-upsell-banner__chevron--open']}` : ''}`}
          width="16"
          height="16"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2.5"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
        >
          <polyline points="6 9 12 15 18 9" />
        </svg>
      </button>

      {isExpanded && (
        <div className={s['checkout-upsell-banner__content']}>
          <ProductRecommendationStrip
            products={products}
            isLoading={isLoading}
            skeletonCount={4}
          />
        </div>
      )}
    </div>
  );
};
