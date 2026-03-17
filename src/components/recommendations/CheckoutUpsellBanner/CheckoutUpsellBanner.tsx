import React, { useState } from 'react';
import { useRecommendedProducts } from '@hooks/product/recommended-products';
import { ProductRecommendationStrip } from '../ProductRecommendationStrip/ProductRecommendationStrip';
import type { CartItem } from '@contexts/CartContext';
import './CheckoutUpsellBanner.css';

interface CheckoutUpsellBannerProps {
  cartItems: CartItem[];
}

export const CheckoutUpsellBanner: React.FC<CheckoutUpsellBannerProps> = ({ cartItems }) => {
  const [isExpanded, setIsExpanded] = useState(false);

  const firstProductId = cartItems[0]?.productId;
  const excludeIds = cartItems.map((i) => i.productId);

  const { data: products = [], isLoading } = useRecommendedProducts({
    algorithm: 'same-seller-popularity',
    productId: firstProductId,
    excludeIds,
    limit: 4,
    enabled: !!firstProductId && isExpanded,
  });

  if (!firstProductId) return null;

  return (
    <div className="checkout-upsell-banner">
      <button
        type="button"
        className="checkout-upsell-banner__toggle"
        onClick={() => setIsExpanded((v) => !v)}
        aria-expanded={isExpanded}
      >
        <span>Aproveite o frete — veja mais desta loja</span>
        <span className="checkout-upsell-banner__icon" aria-hidden="true">
          {isExpanded ? '−' : '+'}
        </span>
      </button>

      {isExpanded && (
        <div className="checkout-upsell-banner__content">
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
