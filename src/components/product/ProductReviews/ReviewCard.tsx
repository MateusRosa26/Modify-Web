import React from 'react';
import { FiStar } from 'react-icons/fi';
import type { ProductReview } from '@hooks/product/use-product-reviews';
import s from './ProductReviews.module.css';

interface ReviewCardProps {
  review: ProductReview;
}

export const ReviewCard: React.FC<ReviewCardProps> = ({ review }) => {
  const userName = review.user
    ? `${review.user.first_name || ''} ${review.user.last_name || ''}`.trim() || 'Usuário'
    : 'Usuário';

  const renderStars = (rating: number) => {
    return Array.from({ length: 5 }, (_, i) => (
      <FiStar
        key={i}
        className={`${s.star} ${i < rating ? s.filled : ''}`}
        size={16}
      />
    ));
  };

  return (
    <div className={s['review-card']}>
      <div className={s['review-header']}>
        <div className={s['review-user']}>
          <div className={s['review-avatar']}>
            {userName.charAt(0).toUpperCase()}
          </div>
          <div className={s['review-user-info']}>
            <div className={s['review-user-name']}>{userName}</div>
            <div className={s['review-date']}>
              {new Date(review.created_at).toLocaleDateString('pt-BR', {
                year: 'numeric',
                month: 'long',
                day: 'numeric'
              })}
            </div>
          </div>
        </div>
        <div className={s['review-rating']}>
          {renderStars(review.rating)}
        </div>
      </div>

      {review.content && (
        <div className={s['review-content']}>
          {review.content}
        </div>
      )}

      {review.review_image && (
        <div className={s['review-image']}>
          <img src={review.review_image} alt="Imagem da avaliação" />
        </div>
      )}

      {(review.quality_rating || review.fit_rating || review.satisfaction_rating) && (
        <div className={s['review-details']}>
          {review.quality_rating && (
            <div className={s['review-detail-item']}>
              <span className={s['detail-label']}>Qualidade:</span>
              <span className={s['detail-value']}>{review.quality_rating}/5</span>
            </div>
          )}
          {review.fit_rating && (
            <div className={s['review-detail-item']}>
              <span className={s['detail-label']}>Caimento:</span>
              <span className={s['detail-value']}>{review.fit_rating}/5</span>
            </div>
          )}
          {review.satisfaction_rating && (
            <div className={s['review-detail-item']}>
              <span className={s['detail-label']}>Satisfação:</span>
              <span className={s['detail-value']}>{review.satisfaction_rating}/5</span>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
