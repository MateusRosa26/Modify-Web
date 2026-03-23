import React, { useEffect } from 'react';
import { FiStar, FiX, FiCheckCircle } from 'react-icons/fi';
import { useStoreReviews } from '@hooks/store/use-store-reviews';
import s from './StoreReviewsModal.module.css';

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
        className={`${s['store-review-star']} ${i < rating ? s.filled : ''}`}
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
    <div className={s['store-reviews-modal-overlay']} onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div
        className={s['store-reviews-modal-content']}
        onMouseDown={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className={s['store-reviews-modal-header']}>
          <h2 className={s['store-reviews-modal-title']}>Avaliações da Loja</h2>
          <button
            className={s['store-reviews-modal-close']}
            onClick={onClose}
            aria-label="Fechar"
          >
            <FiX size={24} />
          </button>
        </div>

        {/* Body */}
        <div className={s['store-reviews-modal-body']}>
          {isLoading ? (
            <div className={s['store-reviews-loading']}>
              <div className={s['loading-spinner']}></div>
              <p>Carregando avaliações...</p>
            </div>
          ) : error ? (
            <div className={s['store-reviews-error']}>
              <p>Erro ao carregar avaliações. Tente novamente mais tarde.</p>
            </div>
          ) : reviews.length === 0 ? (
            <div className={s['store-reviews-empty']}>
              <p>Esta loja ainda não possui avaliações.</p>
            </div>
          ) : (
            <div className={s['store-reviews-list']}>
              {reviews.map((review) => (
                <div key={review.id} className={s['store-review-item']}>
                  {/* Review Header */}
                  <div className={s['store-review-header']}>
                    <div className={s['store-review-user-info']}>
                      <div className={s['store-review-avatar']}>
                        {review.user_name.charAt(0).toUpperCase()}
                      </div>
                      <div className={s['store-review-user-details']}>
                        <div className={s['store-review-user-name']}>
                          {review.user_name}
                          {review.is_verified_purchase && (
                            <span className={s['store-review-verified']} title="Compra verificada">
                              <FiCheckCircle size={14} />
                            </span>
                          )}
                        </div>
                        <div className={s['store-review-date']}>
                          {formatDate(review.created_at)}
                        </div>
                      </div>
                    </div>
                    <div className={s['store-review-rating']}>
                      {renderStars(review.rating)}
                    </div>
                  </div>

                  {/* Product Info */}
                  <div className={s['store-review-product']}>
                    <div className={s['store-review-product-info']}>
                      {review.product_image && (
                        <img
                          src={review.product_image}
                          alt={review.product_name}
                          className={s['store-review-product-image']}
                        />
                      )}
                      <span className={s['store-review-product-name']}>
                        {review.product_name}
                      </span>
                    </div>
                  </div>

                  {/* Review Content */}
                  {review.content && (
                    <div className={s['store-review-content']}>
                      {review.content}
                    </div>
                  )}

                  {/* Review Image */}
                  {review.review_image && (
                    <div className={s['store-review-image-container']}>
                      <img
                        src={review.review_image}
                        alt="Imagem da avaliação"
                        className={s['store-review-image']}
                      />
                    </div>
                  )}

                  {/* Additional Ratings */}
                  {(review.quality_rating || review.fit_rating || review.satisfaction_rating) && (
                    <div className={s['store-review-details']}>
                      {review.quality_rating && (
                        <div className={s['store-review-detail-item']}>
                          <span className={s['store-review-detail-label']}>Qualidade:</span>
                          <span className={s['store-review-detail-value']}>
                            {renderStars(review.quality_rating)}
                          </span>
                        </div>
                      )}
                      {review.fit_rating && (
                        <div className={s['store-review-detail-item']}>
                          <span className={s['store-review-detail-label']}>Caimento:</span>
                          <span className={s['store-review-detail-value']}>
                            {renderStars(review.fit_rating)}
                          </span>
                        </div>
                      )}
                      {review.satisfaction_rating && (
                        <div className={s['store-review-detail-item']}>
                          <span className={s['store-review-detail-label']}>Satisfação:</span>
                          <span className={s['store-review-detail-value']}>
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
