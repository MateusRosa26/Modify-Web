import React, { useEffect } from 'react';
import { FiStar, FiX, FiCheckCircle } from 'react-icons/fi';
import { useStoreReviews } from '@hooks/store/use-store-reviews';
import './StoreReviewsModal.css';

interface StoreReviewsModalProps {
  isOpen: boolean;
  onClose: () => void;
  sellerId: string | null;
}

export const StoreReviewsModal: React.FC<StoreReviewsModalProps> = ({
  isOpen,
  onClose,
  sellerId,
}) => {
  const { reviews, isLoading, error } = useStoreReviews(sellerId);

  // Fechar ao pressionar ESC
  useEffect(() => {
    const handleEscape = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && isOpen) {
        onClose();
      }
    };

    if (isOpen) {
      document.addEventListener('keydown', handleEscape);
      document.body.style.overflow = 'hidden';
    }

    return () => {
      document.removeEventListener('keydown', handleEscape);
      document.body.style.overflow = 'unset';
    };
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const renderStars = (rating: number) => {
    return Array.from({ length: 5 }, (_, i) => (
      <FiStar
        key={i}
        className={`store-review-star ${i < rating ? 'filled' : ''}`}
        size={18}
      />
    ));
  };

  const formatDate = (dateString: string) => {
    const date = new Date(dateString);
    return date.toLocaleDateString('pt-BR', {
      day: '2-digit',
      month: 'long',
      year: 'numeric',
    });
  };

  return (
    <div className="store-reviews-modal-overlay" onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div
        className="store-reviews-modal-content"
        onMouseDown={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="store-reviews-modal-header">
          <h2 className="store-reviews-modal-title">Avaliações da Loja</h2>
          <button
            className="store-reviews-modal-close"
            onClick={onClose}
            aria-label="Fechar"
          >
            <FiX size={24} />
          </button>
        </div>

        {/* Body */}
        <div className="store-reviews-modal-body">
          {isLoading ? (
            <div className="store-reviews-loading">
              <div className="loading-spinner"></div>
              <p>Carregando avaliações...</p>
            </div>
          ) : error ? (
            <div className="store-reviews-error">
              <p>Erro ao carregar avaliações. Tente novamente mais tarde.</p>
            </div>
          ) : reviews.length === 0 ? (
            <div className="store-reviews-empty">
              <p>Esta loja ainda não possui avaliações.</p>
            </div>
          ) : (
            <div className="store-reviews-list">
              {reviews.map((review) => (
                <div key={review.id} className="store-review-item">
                  {/* Review Header */}
                  <div className="store-review-header">
                    <div className="store-review-user-info">
                      <div className="store-review-avatar">
                        {review.user_name.charAt(0).toUpperCase()}
                      </div>
                      <div className="store-review-user-details">
                        <div className="store-review-user-name">
                          {review.user_name}
                          {review.is_verified_purchase && (
                            <span className="store-review-verified" title="Compra verificada">
                              <FiCheckCircle size={14} />
                            </span>
                          )}
                        </div>
                        <div className="store-review-date">
                          {formatDate(review.created_at)}
                        </div>
                      </div>
                    </div>
                    <div className="store-review-rating">
                      {renderStars(review.rating)}
                    </div>
                  </div>

                  {/* Product Info */}
                  <div className="store-review-product">
                    <div className="store-review-product-info">
                      {review.product_image && (
                        <img
                          src={review.product_image}
                          alt={review.product_name}
                          className="store-review-product-image"
                        />
                      )}
                      <span className="store-review-product-name">
                        {review.product_name}
                      </span>
                    </div>
                  </div>

                  {/* Review Content */}
                  {review.content && (
                    <div className="store-review-content">
                      {review.content}
                    </div>
                  )}

                  {/* Review Image */}
                  {review.review_image && (
                    <div className="store-review-image-container">
                      <img
                        src={review.review_image}
                        alt="Imagem da avaliação"
                        className="store-review-image"
                      />
                    </div>
                  )}

                  {/* Additional Ratings */}
                  {(review.quality_rating || review.fit_rating || review.satisfaction_rating) && (
                    <div className="store-review-details">
                      {review.quality_rating && (
                        <div className="store-review-detail-item">
                          <span className="store-review-detail-label">Qualidade:</span>
                          <span className="store-review-detail-value">
                            {renderStars(review.quality_rating)}
                          </span>
                        </div>
                      )}
                      {review.fit_rating && (
                        <div className="store-review-detail-item">
                          <span className="store-review-detail-label">Caimento:</span>
                          <span className="store-review-detail-value">
                            {renderStars(review.fit_rating)}
                          </span>
                        </div>
                      )}
                      {review.satisfaction_rating && (
                        <div className="store-review-detail-item">
                          <span className="store-review-detail-label">Satisfação:</span>
                          <span className="store-review-detail-value">
                            {renderStars(review.satisfaction_rating)}
                          </span>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
