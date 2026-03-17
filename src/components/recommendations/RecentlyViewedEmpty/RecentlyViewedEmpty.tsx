import React from 'react';
import { useRecentlyViewed } from '@hooks/product/use-recently-viewed';
import { ProductRecommendationStrip } from '../ProductRecommendationStrip/ProductRecommendationStrip';

interface RecentlyViewedEmptyProps {
  onClose: () => void;
}

export const RecentlyViewedEmpty: React.FC<RecentlyViewedEmptyProps> = ({ onClose }) => {
  const { recentlyViewed, isLoading, hasViewed } = useRecentlyViewed({ limit: 6 });

  return (
    <>
      <div className="empty-cart">
        <p>Seu carrinho está vazio.</p>
        <button className="btn-continue" onClick={onClose}>
          Continuar Comprando
        </button>
      </div>

      {hasViewed && (
        <div style={{ marginTop: '1.5rem' }}>
          <ProductRecommendationStrip
            title="Vistos Recentemente"
            products={recentlyViewed}
            isLoading={isLoading}
            skeletonCount={4}
          />
        </div>
      )}
    </>
  );
};
