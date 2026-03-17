import React from 'react';
import { ProductCard } from '@components/marketplace/Cards/ProductCard';
import type { RecommendedProduct } from '@hooks/product/recommended-products';
import './ProductRecommendationStrip.css';

interface ProductRecommendationStripProps {
  title?: string;
  products: RecommendedProduct[];
  isLoading?: boolean;
  skeletonCount?: number;
  grid?: boolean;
  onProductClick?: (productId: string) => void;
}

export const ProductRecommendationStrip: React.FC<ProductRecommendationStripProps> = ({
  title,
  products,
  isLoading = false,
  skeletonCount = 4,
  grid = false,
  onProductClick,
}) => {
  if (!isLoading && products.length === 0) return null;

  return (
    <div className={`recommendation-strip${grid ? ' recommendation-strip--grid' : ''}`}>
      {title && <h3 className="recommendation-strip__title">{title}</h3>}
      <div className="recommendation-strip__scroll">
        {isLoading
          ? Array.from({ length: skeletonCount }).map((_, i) => (
              <div key={i} className="recommendation-strip__skeleton" aria-hidden="true" />
            ))
          : products.map((product) => (
              <div key={product.id} className="recommendation-strip__item">
                <ProductCard
                  product={product}
                  onClick={onProductClick ? () => onProductClick(product.id) : undefined}
                />
              </div>
            ))}
      </div>
    </div>
  );
};
