import React from 'react';
import { ProductCard } from '@components/marketplace/Cards/ProductCard';
import type { RecommendedProduct } from '@hooks/product/recommended-products';
import s from './ProductRecommendationStrip.module.css';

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
    <div className={`${s['recommendation-strip']}${grid ? ` ${s['recommendation-strip--grid']}` : ''}`}>
      {title && <h3 className={s['recommendation-strip__title']}>{title}</h3>}
      <div className={s['recommendation-strip__scroll']}>
        {isLoading
          ? Array.from({ length: skeletonCount }).map((_, i) => (
              <div key={i} className={s['recommendation-strip__skeleton']} aria-hidden="true" />
            ))
          : products.map((product) => (
              <div key={product.id} className={s['recommendation-strip__item']}>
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
