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
  const { data: similar = [], isLoading: isSimilarLoading } = useRecommendedProducts({
    algorithm: 'category-gender-price',
    productId,
    categoryId,
    gender,
    price,
    limit: 6,
    enabled: !!categoryId,
  });

  const { data: complementary = [], isLoading: isComplementaryLoading } = useRecommendedProducts({
    algorithm: 'complementary-categories',
    productId,
    categoryId,
    limit: 6,
    enabled: !!categoryId,
  });

  const hasSimilar = isSimilarLoading || similar.length > 0;
  const hasComplementary = isComplementaryLoading || complementary.length > 0;

  if (!hasSimilar && !hasComplementary) return null;

  return (
    <div className="product-upsell-section">
      {hasSimilar && (
        <ProductRecommendationStrip
          title="Você Também Pode Gostar"
          products={similar}
          isLoading={isSimilarLoading}
          skeletonCount={6}
          grid
        />
      )}
      {hasComplementary && (
        <ProductRecommendationStrip
          title="Complete o Look"
          products={complementary}
          isLoading={isComplementaryLoading}
          skeletonCount={6}
          grid
        />
      )}
    </div>
  );
};
