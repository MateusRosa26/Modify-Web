// =====================================================
// COMPONENTE: GenderConflictModal
// Modal para resolver conflito de gênero em categorias
// que têm defaults diferentes por gênero
// =====================================================

import React, { useEffect, useState } from 'react';
import { FiAlertTriangle, FiX } from 'react-icons/fi';
import type { Gender, GenderDefaults } from '../../../lib/size-tables/types';
import s from './GenderConflictModal.module.css';

export interface GenderConflictModalProps {
  isOpen: boolean;
  onClose: () => void;
  onConfirm: (selectedGender: Gender) => void;
  categoryName: string;
  conflictingGenders: Gender[];
  defaultsPerGender: Partial<Record<Gender, GenderDefaults>>;
}

// Mapeamento de gênero para label amigável
const GENDER_LABELS: Record<Gender, string> = {
  MASCULINO: 'Masculino',
  FEMININO: 'Feminino',
  UNISEX: 'Unissex',
};

// Função para formatar a lista de tamanhos
function formatSizes(sizes: string[]): string {
  if (sizes.length <= 3) {
    return sizes.join(', ');
  }
  return `${sizes[0]} a ${sizes[sizes.length - 1]}`;
}

export const GenderConflictModal: React.FC<GenderConflictModalProps> = ({
  isOpen,
  onClose,
  onConfirm,
  categoryName,
  conflictingGenders,
  defaultsPerGender,
}) => {
  const [selectedGender, setSelectedGender] = useState<Gender | null>(null);

  // Reset ao abrir
  useEffect(() => {
    if (isOpen) {
      setSelectedGender(null);
    }
  }, [isOpen]);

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

  const handleConfirm = () => {
    if (selectedGender) {
      onConfirm(selectedGender);
    }
  };

  return (
    <div className={s['gender-conflict-overlay']} onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div
        className={s['gender-conflict-content']}
        onMouseDown={(e) => e.stopPropagation()}
      >
        <button
          className={s['gender-conflict-close']}
          onClick={onClose}
          aria-label="Fechar"
        >
          <FiX />
        </button>

        <div className={s['gender-conflict-icon-wrapper']}>
          <FiAlertTriangle className={s['gender-conflict-icon']} />
        </div>

        <div className={s['gender-conflict-text']}>
          <h3 className={s['gender-conflict-title']}>Conflito de Gênero</h3>
          <p className={s['gender-conflict-message']}>
            Você selecionou múltiplos gêneros para a categoria <strong>"{categoryName}"</strong>,
            que possui tabelas de tamanhos diferentes por gênero.
          </p>
          <p className={s['gender-conflict-question']}>
            Qual padrão deseja usar como base?
          </p>
        </div>

        <div className={s['gender-conflict-options']}>
          {conflictingGenders.map((gender) => {
            const defaults = defaultsPerGender[gender];
            if (!defaults) return null;

            const isSelected = selectedGender === gender;

            return (
              <button
                key={gender}
                type="button"
                className={`${s['gender-conflict-option']} ${isSelected ? s.selected : ''}`}
                onClick={() => setSelectedGender(gender)}
              >
                <div className={s['gender-option-radio']}>
                  <div className={`${s['gender-option-radio-inner']} ${isSelected ? s.checked : ''}`} />
                </div>
                <div className={s['gender-option-info']}>
                  <span className={s['gender-option-label']}>
                    {GENDER_LABELS[gender]}
                  </span>
                  <span className={s['gender-option-details']}>
                    Tamanhos: {formatSizes(defaults.sizes)}
                  </span>
                  <span className={s['gender-option-measurements']}>
                    Medidas: {defaults.measurements.join(', ')}
                  </span>
                </div>
              </button>
            );
          })}
        </div>

        <p className={s['gender-conflict-note']}>
          Você poderá personalizar a tabela após escolher o padrão base.
        </p>

        <div className={s['gender-conflict-buttons']}>
          <button
            className={`${s['gender-conflict-button']} ${s.secondary}`}
            onClick={onClose}
          >
            Cancelar
          </button>
          <button
            className={`${s['gender-conflict-button']} ${s.primary}`}
            onClick={handleConfirm}
            disabled={!selectedGender}
          >
            Confirmar
          </button>
        </div>
      </div>
    </div>
  );
};

export default GenderConflictModal;
