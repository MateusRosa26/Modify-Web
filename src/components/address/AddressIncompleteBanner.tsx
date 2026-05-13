import React from 'react';
import { FiAlertTriangle } from 'react-icons/fi';
import s from './AddressIncompleteBanner.module.css';

interface AddressIncompleteBannerProps {
  /** Quando true, renderiza o banner. */
  show: boolean;
  /** Label do CTA. Default: "Editar endereço". */
  ctaLabel?: string;
  /** Callback do CTA. Se omitido, banner aparece sem botão. */
  onEdit?: () => void;
  /** Texto customizado. Default explica o problema para etiqueta. */
  message?: string;
}

const DEFAULT_MESSAGE =
  'Seu endereço está sem o número ou bairro. Atualize para que sua etiqueta de envio saia completa.';

export const AddressIncompleteBanner: React.FC<AddressIncompleteBannerProps> = ({
  show,
  ctaLabel = 'Editar endereço',
  onEdit,
  message = DEFAULT_MESSAGE,
}) => {
  if (!show) return null;

  return (
    <div className={s.banner} role="alert" aria-live="polite">
      <FiAlertTriangle className={s.icon} aria-hidden="true" />
      <span className={s.text}>{message}</span>
      {onEdit && (
        <button type="button" className={s.cta} onClick={onEdit}>
          {ctaLabel}
        </button>
      )}
    </div>
  );
};

interface AddressMinimal {
  number?: string | null;
  neighborhood?: string | null;
}

/**
 * Helper para decidir se um endereço precisa de revisão.
 * Retorna false para null/undefined (ausência ≠ incompleto).
 * Retorna false quando number é "S/N" (já é fallback explícito do user).
 */
export function isAddressIncomplete(
  addr: AddressMinimal | null | undefined
): boolean {
  if (!addr) return false;
  const hasNumber = (addr.number ?? '').trim().length > 0;
  const hasNeighborhood = (addr.neighborhood ?? '').trim().length > 0;
  return !hasNumber || !hasNeighborhood;
}
