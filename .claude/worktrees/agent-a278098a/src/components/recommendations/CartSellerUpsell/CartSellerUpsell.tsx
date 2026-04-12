import React from 'react';
import { useRecommendedProducts } from '@hooks/product/recommended-products';
import { ProductRecommendationStrip } from '../ProductRecommendationStrip/ProductRecommendationStrip';
import type { CartItem } from '@contexts/CartContext';

interface CartSellerUpsellProps {
  items: CartItem[];
}

export const CartSellerUpsell: React.FC<CartSellerUpsellProps> = ({ items }) => {
  const firstProductId = items[0]?.productId;
  const excludeIds = items.map((i) => i.productId);

  const { data: products = [], isLoading } = useRecommendedProducts({
    algorithm: 'same-seller-popularity',
    productId: firstProductId,
    excludeIds,
    limit: 4,
    enabled: !!firstProductId,
  });

  if (!isLoading && products.length === 0) return null;

  return (
    <div className="cart-seller-upsell">
      <ProductRecommendationStrip
        title={`Mais de ${items[0]?.sellerName || 'esta loja'}`}
        products={products}
        isLoading={isLoading}
        skeletonCount={4}
      />
    </div>
  );
};
