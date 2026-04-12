import React from 'react';
import { useRecommendedProducts } from '@hooks/product/recommended-products';
import { ProductRecommendationStrip } from '../ProductRecommendationStrip/ProductRecommendationStrip';

interface ProductUpsellSectionProps {
  productId: string;
  categoryId?: string;
  gender?: string;
  price?: number;
}

export const ProductUpsellSection: React.FC<ProductUpsellSectionProps> = ({
  productId,
  categoryId,
  gender,
  price,
}) => {
  const { data: similar = [], isLoading } = useRecommendedProducts({
    algorithm: 'category-gender-price',
    productId,
    categoryId,
    gender,
    price,
    limit: 6,
    enabled: !!categoryId,
  });

  if (!isLoading && similar.length === 0) return null;

  return (
    <div className="product-upsell-section">
      <ProductRecommendationStrip
        title="Você Também Pode Gostar"
        products={similar}
        isLoading={isLoading}
        skeletonCount={6}
        grid
      />
    </div>
  );
};
