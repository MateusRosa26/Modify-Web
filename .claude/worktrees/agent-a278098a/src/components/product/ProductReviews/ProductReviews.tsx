import React, { useState } from 'react';
import { useProductReviews } from '@hooks/product/use-product-reviews';
import { ReviewCard } from './ReviewCard';
import { FiStar } from 'react-icons/fi';
import s from './ProductReviews.module.css';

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
      <div className={s['product-reviews-loading']}>
        <p>Carregando avaliações...</p>
      </div>
    );
  }

  if (error) {
    return (
      <div className={s['product-reviews-error']}>
        <p>Erro ao carregar avaliações. Tente novamente mais tarde.</p>
      </div>
    );
  }

  if (!data || data.reviews.length === 0) {
    return (
      <div className={s['product-reviews-empty']}>
        <p>Este produto ainda não possui avaliações.</p>
      </div>
    );
  }

  const { reviews, summary } = data;
  const displayedReviews = reviews.slice(0, displayCount);
  const hasMore = reviews.length > displayCount;

  const renderStars = (rating: number) => {
    return Array.from({ length: 5 }, (_, i) => (
      <FiStar
        key={i}
        className={`${s.star} ${i < rating ? s.filled : ''}`}
        size={20}
      />
    ));
  };

  return (
    <div className={s['product-reviews']}>
      {/* Summary */}
      <div className={s['reviews-summary']}>
        <div className={s['summary-rating']}>
          <div className={s['summary-rating-value']}>{summary.averageRating.toFixed(1)}</div>
          <div className={s['summary-rating-stars']}>
            {renderStars(Math.round(summary.averageRating))}
          </div>
          <div className={s['summary-rating-count']}>
            {summary.totalReviews} {summary.totalReviews === 1 ? 'avaliação' : 'avaliações'}
          </div>
        </div>

        {/* Rating Distribution */}
        <div className={s['rating-distribution']}>
          {[5, 4, 3, 2, 1].map((rating) => {
            const count = summary.ratingDistribution[rating as keyof typeof summary.ratingDistribution];
            const percentage = summary.totalReviews > 0 ? (count / summary.totalReviews) * 100 : 0;
            return (
              <div key={rating} className={s['rating-bar-item']}>
                <span className={s['rating-bar-label']}>{rating} estrelas</span>
                <div className={s['rating-bar']}>
                  <div
                    className={s['rating-bar-fill']}
                    style={{ width: `${percentage}%` }}
                  />
                </div>
                <span className={s['rating-bar-count']}>{count}</span>
              </div>
            );
          })}
        </div>
      </div>

      {/* Reviews List */}
      <div className={s['reviews-list']}>
        {displayedReviews.map((review) => (
          <ReviewCard key={review.id} review={review} />
        ))}
      </div>

      {/* Load More */}
      {hasMore && (
        <div className={s['reviews-load-more']}>
          <button
            className={s['btn-load-more']}
            onClick={() => setDisplayCount(displayCount + 10)}
          >
            Carregar mais avaliações ({reviews.length - displayCount} restantes)
          </button>
        </div>
      )}
    </div>
  );
};
