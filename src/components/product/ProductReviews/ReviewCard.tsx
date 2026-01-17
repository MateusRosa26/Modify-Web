import React from 'react';
import { FiStar } from 'react-icons/fi';
import type { ProductReview } from '@hooks/product/use-product-reviews';
import './ProductReviews.css';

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
        className={`star ${i < rating ? 'filled' : ''}`}
        size={16}
      />
    ));
  };

  return (
    <div className="review-card">
      <div className="review-header">
        <div className="review-user">
          <div className="review-avatar">
            {userName.charAt(0).toUpperCase()}
          </div>
          <div className="review-user-info">
            <div className="review-user-name">{userName}</div>
            <div className="review-date">
              {new Date(review.created_at).toLocaleDateString('pt-BR', {
                year: 'numeric',
                month: 'long',
                day: 'numeric'
              })}
            </div>
          </div>
        </div>
        <div className="review-rating">
          {renderStars(review.rating)}
        </div>
      </div>
      
      {review.is_verified_purchase && (
        <div className="review-verified-badge">
          ✓ Compra verificada
        </div>
      )}

      {review.content && (
        <div className="review-content">
          {review.content}
        </div>
      )}

      {review.review_image && (
        <div className="review-image">
          <img src={review.review_image} alt="Imagem da avaliação" />
        </div>
      )}

      {(review.quality_rating || review.fit_rating || review.satisfaction_rating) && (
        <div className="review-details">
          {review.quality_rating && (
            <div className="review-detail-item">
              <span className="detail-label">Qualidade:</span>
              <span className="detail-value">{review.quality_rating}/5</span>
            </div>
          )}
          {review.fit_rating && (
            <div className="review-detail-item">
              <span className="detail-label">Caimento:</span>
              <span className="detail-value">{review.fit_rating}/5</span>
            </div>
          )}
          {review.satisfaction_rating && (
            <div className="review-detail-item">
              <span className="detail-label">Satisfação:</span>
              <span className="detail-value">{review.satisfaction_rating}/5</span>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
