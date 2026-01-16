import React from 'react';
import type { ProductReview } from '@hooks/product';
import './ProductReviews.css';

export interface ReviewCardProps {
  review: ProductReview;
}

export const ReviewCard: React.FC<ReviewCardProps> = React.memo(({ review }) => {
  // Formatar nome do usuário
  const userName = React.useMemo(() => {
    if (review.user) {
      const firstName = review.user.first_name || '';
      const lastName = review.user.last_name || '';
      const fullName = `${firstName} ${lastName}`.trim();
      return fullName || 'Usuário';
    }
    return 'Usuário';
  }, [review.user]);

  // Formatar data da review
  const formattedDate = React.useMemo(() => {
    try {
      const date = new Date(review.created_at);
      return new Intl.DateTimeFormat('pt-BR', {
        day: '2-digit',
        month: 'long',
        year: 'numeric'
      }).format(date);
    } catch {
      return '';
    }
  }, [review.created_at]);

  // Renderizar estrelas
  const renderStars = (rating: number) => {
    return Array.from({ length: 5 }, (_, index) => (
      <span
        key={index}
        className={`star ${index < rating ? 'filled' : 'empty'}`}
        aria-hidden="true"
      >
        ⭐
      </span>
    ));
  };

  return (
    <article className="review-card">
      <div className="review-header">
        <div className="review-user-info">
          <div className="review-user-avatar">
            {userName.charAt(0).toUpperCase()}
          </div>
          <div className="review-user-details">
            <h3 className="review-user-name">{userName}</h3>
            {review.is_verified_purchase && (
              <span className="review-verified-badge" title="Compra verificada">
                ✓ Compra verificada
              </span>
            )}
          </div>
        </div>
        <div className="review-meta">
          <div className="review-rating" aria-label={`Avaliação: ${review.rating} de 5 estrelas`}>
            {renderStars(review.rating)}
          </div>
          <time className="review-date" dateTime={review.created_at}>
            {formattedDate}
          </time>
        </div>
      </div>
      
      {review.content && (
        <div className="review-content">
          <p>{review.content}</p>
        </div>
      )}

      {review.review_image && (
        <div className="review-image">
          <img
            src={review.review_image}
            alt={`Imagem enviada por ${userName}`}
            loading="lazy"
          />
        </div>
      )}
    </article>
  );
});

ReviewCard.displayName = 'ReviewCard';
