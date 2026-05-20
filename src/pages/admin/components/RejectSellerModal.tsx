import React, { useState } from 'react';
import s from './RejectSellerModal.module.css';

interface Props {
  sellerId: string;
  sellerName: string;
  isOpen: boolean;
  isSubmitting: boolean;
  onClose: () => void;
  onConfirm: (sellerId: string, reason: string) => Promise<void> | void;
}

export const RejectSellerModal: React.FC<Props> = ({
  sellerId,
  sellerName,
  isOpen,
  isSubmitting,
  onClose,
  onConfirm,
}) => {
  const [reason, setReason] = useState('');

  if (!isOpen) return null;

  const handleSubmit = async () => {
    if (reason.trim().length < 10) return;
    await onConfirm(sellerId, reason.trim());
    setReason('');
    onClose();
  };

  return (
    <div className={s.overlay} onClick={onClose}>
      <div className={s.modal} onClick={(e) => e.stopPropagation()}>
        <h2>Rejeitar loja: {sellerName}</h2>
        <p>O vendedor verá este motivo no dashboard. Seja claro e respeitoso.</p>
        <textarea
          value={reason}
          onChange={(e) => setReason(e.target.value)}
          placeholder="Ex: As fotos dos produtos não atendem ao padrão da Modify. Solicitamos imagens com fundo neutro..."
          rows={6}
          maxLength={500}
        />
        <div className={s.charCount}>{reason.length}/500</div>
        <div className={s.actions}>
          <button type="button" onClick={onClose} disabled={isSubmitting}>
            Cancelar
          </button>
          <button
            type="button"
            onClick={handleSubmit}
            disabled={reason.trim().length < 10 || isSubmitting}
            className={s.reject}
          >
            {isSubmitting ? 'Rejeitando…' : 'Rejeitar loja'}
          </button>
        </div>
      </div>
    </div>
  );
};
