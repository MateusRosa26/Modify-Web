import React from 'react';
import { useProductReviews } from '@hooks/product';
import { ReviewCard } from './ReviewCard';
import './ProductReviews.css';

export interface ProductReviewsProps {
  productId: string;
  initialDisplayCount?: number;
}

export const ProductReviews: React.FC<ProductReviewsProps> = ({
  productId,
  initialDisplayCount = 3
}) => {
  const { data, isLoading, error } = useProductReviews(productId);
  const [showAll, setShowAll] = React.useState(false);

  const reviews = data?.reviews || [];
  const summary = data?.summary || {
    averageRating: 0,
    totalReviews: 0,
    ratingDistribution: { 5: 0, 4: 0, 3: 0, 2: 0, 1: 0 },
    verifiedPurchases: 0
  };

  const displayedReviews = showAll ? reviews : reviews.slice(0, initialDisplayCount);
  const hasMoreReviews = reviews.length > initialDisplayCount;

  // Renderizar estrelas para rating médio
  const renderAverageStars = (rating: number) => {
    const fullStars = Math.floor(rating);
    const hasHalfStar = rating % 1 >= 0.5;
    
    return Array.from({ length: 5 }, (_, index) => {
      if (index < fullStars) {
        return <span key={index} className="star filled" aria-hidden="true">⭐</span>;
      } else if (index === fullStars && hasHalfStar) {
        return <span key={index} className="star half" aria-hidden="true">⭐</span>;
      } else {
        return <span key={index} className="star empty" aria-hidden="true">⭐</span>;
      }
    });
  };

  if (isLoading) {
    return (
      <section className="product-reviews-section">
        <div className="reviews-loading">
          <p>Carregando avaliações...</p>
        </div>
      </section>
    );
  }

  if (error) {
    return (
      <section className="product-reviews-section">
        <div className="reviews-error">
          <p>Não foi possível carregar as avaliações. Tente novamente mais tarde.</p>
        </div>
      </section>
    );
  }

  if (summary.totalReviews === 0) {
    return (
      <section className="product-reviews-section">
        <h2 className="reviews-section-title">Avaliações</h2>
        <div className="reviews-empty">
          <p>Este produto ainda não possui avaliações.</p>
        </div>
      </section>
    );
  }

  return (
    <section className="product-reviews-section">
      <div className="reviews-header">
        <h2 className="reviews-section-title">Avaliações</h2>
        <div className="reviews-summary">
          <div className="reviews-rating-display" aria-label={`Avaliação média: ${summary.averageRating} de 5 estrelas`}>
            {renderAverageStars(summary.averageRating)}
            <span className="reviews-average-rating">{summary.averageRating.toFixed(1)}</span>
            <span className="reviews-total-count">
              ({summary.totalReviews} {summary.totalReviews === 1 ? 'avaliação' : 'avaliações'})
            </span>
          </div>
          {summary.verifiedPurchases > 0 && (
            <div className="reviews-verified-count">
              {summary.verifiedPurchases} {summary.verifiedPurchases === 1 ? 'compra verificada' : 'compras verificadas'}
            </div>
          )}
        </div>
      </div>

      {summary.totalReviews > 0 && (
        <div className="reviews-list">
          {displayedReviews.map((review) => (
            <ReviewCard key={review.id} review={review} />
          ))}
        </div>
      )}

      {hasMoreReviews && !showAll && (
        <div className="reviews-actions">
          <button
            className="btn-show-all-reviews"
            onClick={() => setShowAll(true)}
            aria-label="Ver todas as avaliações"
          >
            Ver todas as avaliações ({reviews.length})
          </button>
        </div>
      )}

      {showAll && hasMoreReviews && (
        <div className="reviews-actions">
          <button
            className="btn-show-all-reviews"
            onClick={() => setShowAll(false)}
            aria-label="Mostrar menos avaliações"
          >
            Mostrar menos
          </button>
        </div>
      )}
    </section>
  );
};
