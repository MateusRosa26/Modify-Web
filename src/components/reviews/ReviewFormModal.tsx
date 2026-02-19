import React, { useState, useCallback } from 'react';
import { FiStar, FiX } from 'react-icons/fi';
import { useSubmitProductReview } from '@hooks/user/use-submit-product-review';
import { useImageUpload } from '@hooks/utils/use-image-upload';
import './ReviewFormModal.css';

export interface ReviewFormModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess?: () => void;
  orderId: string;
  productId: string;
  sellerId: string;
  productName: string;
}

export const ReviewFormModal: React.FC<ReviewFormModalProps> = ({
  isOpen,
  onClose,
  onSuccess,
  orderId,
  productId,
  sellerId,
  productName,
}) => {
  const [qualityRating, setQualityRating] = useState<number | null>(null);
  const [fitRating, setFitRating] = useState<number | null>(null);
  const [satisfactionRating, setSatisfactionRating] = useState<number | null>(null);
  const [content, setContent] = useState('');
  const [imageFile, setImageFile] = useState<File | null>(null);

  const submitReview = useSubmitProductReview();
  const { uploadImage, isUploading: isUploadingImage } = useImageUpload({
    userType: 'user',
    area: 'review',
    entityId: productId,
  });

  const values = [qualityRating, fitRating, satisfactionRating].filter((n): n is number => n != null);
  const averageRating = values.length > 0 ? values.reduce((a, b) => a + b, 0) / values.length : 0;
  const computedRating = Math.min(5, Math.max(1, Math.round(averageRating * 10) / 10));
  const ratingForSubmit = Math.min(5, Math.max(1, Math.round(averageRating)));
  const canSubmit = values.length > 0;

  const handleSubmit = useCallback(async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canSubmit || ratingForSubmit < 1 || ratingForSubmit > 5) return;

    let finalImageUrl: string | null = null;
    if (imageFile) {
      try {
        const result = await uploadImage(imageFile);
        if (result?.success && result?.image?.webpUrl) {
          finalImageUrl = result.image.webpUrl;
        }
      } catch (err) {
        console.error('Erro ao enviar imagem:', err);
        return;
      }
    }

    try {
      await submitReview.mutateAsync({
        orderId,
        productId,
        sellerId,
        rating: ratingForSubmit,
        content: content.trim() || '',
        quality_rating: qualityRating ?? undefined,
        fit_rating: fitRating ?? undefined,
        satisfaction_rating: satisfactionRating ?? undefined,
        review_image: finalImageUrl ?? undefined,
      });
      onSuccess?.();
      onClose();
    } catch (err) {
      console.error('Erro ao enviar avaliação:', err);
    }
  }, [canSubmit, ratingForSubmit, content, qualityRating, fitRating, satisfactionRating, imageFile, orderId, productId, sellerId, uploadImage, submitReview, onSuccess, onClose]);

  const renderStars = (value: number, setValue: ((n: number) => void) | null, size = 24) => (
    <div className={`review-form-stars ${setValue ? '' : 'review-form-stars-readonly'}`}>
      {[1, 2, 3, 4, 5].map((n) => (
        <button
          key={n}
          type="button"
          className={`review-form-star ${n <= value ? 'filled' : ''}`}
          onClick={setValue ? () => setValue(n) : undefined}
          disabled={!setValue}
          aria-label={setValue ? `${n} estrela${n > 1 ? 's' : ''}` : undefined}
        >
          <FiStar size={size} />
        </button>
      ))}
    </div>
  );

  const renderStarsReadOnly = (value: number, size = 24) => renderStars(value, null, size);

  if (!isOpen) return null;

  return (
    <div
      className="review-form-modal-overlay"
      onMouseDown={(e) => e.target === e.currentTarget && onClose()}
    >
      <div className="review-form-modal-content" onMouseDown={(e) => e.stopPropagation()}>
        <div className="review-form-modal-header">
          <h2 className="review-form-modal-title">Avaliar {productName}</h2>
          <button type="button" className="review-form-modal-close" onClick={onClose} aria-label="Fechar">
            <FiX size={24} />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="review-form-modal-body">
          <div className="review-form-field">
            <label>Qualidade</label>
            {renderStars(qualityRating ?? 0, (n) => setQualityRating(n === qualityRating ? null : n), 20)}
          </div>
          <div className="review-form-field">
            <label>Caimento</label>
            {renderStars(fitRating ?? 0, (n) => setFitRating(n === fitRating ? null : n), 20)}
          </div>
          <div className="review-form-field">
            <label>Satisfação</label>
            {renderStars(satisfactionRating ?? 0, (n) => setSatisfactionRating(n === satisfactionRating ? null : n), 20)}
          </div>

          <div className="review-form-field review-form-field-computed">
            <label>Sua nota geral</label>
            <p className="review-form-computed-hint">Média dos critérios acima (não editável)</p>
            {renderStarsReadOnly(values.length > 0 ? ratingForSubmit : 0, 20)}
            {values.length > 0 && (
              <span className="review-form-computed-value">{computedRating.toFixed(1)}</span>
            )}
          </div>

          <div className="review-form-field">
            <label>Comentário (opcional)</label>
            <textarea
              className="review-form-textarea"
              value={content}
              onChange={(e) => setContent(e.target.value)}
              placeholder="Conte sua experiência com o produto..."
              rows={4}
            />
          </div>

          <div className="review-form-field">
            <label>Foto (opcional)</label>
            <input
              type="file"
              accept="image/jpeg,image/png,image/webp,image/gif"
              onChange={(e) => setImageFile(e.target.files?.[0] ?? null)}
              className="review-form-file"
            />
            {isUploadingImage && <p className="review-form-uploading">Enviando imagem...</p>}
          </div>

          {submitReview.isError && (
            <p className="review-form-error">
              Não foi possível enviar a avaliação. Tente novamente.
            </p>
          )}

          <div className="review-form-actions">
            <button type="button" className="review-form-btn review-form-btn-secondary" onClick={onClose}>
              Cancelar
            </button>
            <button
              type="submit"
              className="review-form-btn review-form-btn-primary"
              disabled={!canSubmit || submitReview.isPending || isUploadingImage}
            >
              {submitReview.isPending ? 'Enviando...' : 'Enviar avaliação'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
