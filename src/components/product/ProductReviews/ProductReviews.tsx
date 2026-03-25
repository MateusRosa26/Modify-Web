import React, { useState } from 'react';
import { useProductReviews } from '@hooks/product/use-product-reviews';
import { ReviewCard } from './ReviewCard';
import { AiFillStar, AiOutlineStar } from 'react-icons/ai';
import './ProductReviews.css';

export interface ProductReviewsProps {
  productId: string;
  initialDisplayCount?: number;
}

export const ProductReviews: React.FC<ProductReviewsProps> = ({
  productId,
  initialDisplayCount = 10
}) => {
  const { data, isLoading, error } = useProductReviews(productId);
  const [displayCount, setDisplayCount] = useState(initialDisplayCount);

  if (isLoading) {
    return (
      <div className="product-reviews-loading">
        <p>Carregando avaliações...</p>
      </div>
    );
  }

  if (error) {
    return (
      <div className="product-reviews-error">
        <p>Erro ao carregar avaliações. Tente novamente mais tarde.</p>
      </div>
    );
  }

  if (!data || data.reviews.length === 0) {
    return (
      <div className="product-reviews-empty">
        <p>Este produto ainda não possui avaliações.</p>
      </div>
    );
  }

  const { reviews, summary } = data;
  const displayedReviews = reviews.slice(0, displayCount);
  const hasMore = reviews.length > displayCount;

  const renderStars = (rating: number) =>
    Array.from({ length: 5 }, (_, i) =>
      i < rating
        ? <AiFillStar key={i} size={20} color="#f59e0b" />
        : <AiOutlineStar key={i} size={20} color="#ddd" />
    );

  return (
    <div className="product-reviews">
      {/* Summary */}
      <div className="reviews-summary">
        <div className="summary-rating">
          <div className="summary-rating-value">{summary.averageRating.toFixed(1)}</div>
          <div className="summary-rating-stars">
            {renderStars(Math.round(summary.averageRating))}
          </div>
          <div className="summary-rating-count">
            {summary.totalReviews} {summary.totalReviews === 1 ? 'avaliação' : 'avaliações'}
          </div>
        </div>

        {/* Rating Distribution */}
        <div className="rating-distribution">
          {[5, 4, 3, 2, 1].map((rating) => {
            const count = summary.ratingDistribution[rating as keyof typeof summary.ratingDistribution];
            const percentage = summary.totalReviews > 0 ? (count / summary.totalReviews) * 100 : 0;
            return (
              <div key={rating} className="rating-bar-item">
                <span className="rating-bar-label">{rating} estrelas</span>
                <div className="rating-bar">
                  <div
                    className="rating-bar-fill"
                    style={{ width: `${percentage}%` }}
                  />
                </div>
                <span className="rating-bar-count">{count}</span>
              </div>
            );
          })}
        </div>
      </div>

      {/* Reviews List */}
      <div className="reviews-list">
        {displayedReviews.map((review) => (
          <ReviewCard key={review.id} review={review} />
        ))}
      </div>

      {/* Load More */}
      {hasMore && (
        <div className="reviews-load-more">
          <button
            className="btn-load-more"
            onClick={() => setDisplayCount(displayCount + 10)}
          >
            Carregar mais avaliações ({reviews.length - displayCount} restantes)
          </button>
        </div>
      )}
    </div>
  );
};
