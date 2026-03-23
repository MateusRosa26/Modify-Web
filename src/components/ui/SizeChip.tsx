import React from 'react';
import s from './ui-chips.module.css';

interface SizeChipProps {
  size: string;
  isSelected: boolean;
  onClick: (size: string) => void;
  isDisabled?: boolean;
}

export const SizeChip: React.FC<SizeChipProps> = ({
  size,
  isSelected,
  onClick,
  isDisabled = false,
}) => {
  return (
    <button
      type="button"
      className={`${s['size-chip']} ${isSelected ? s['size-chip--selected'] : ''} ${isDisabled ? s['size-chip--disabled'] : ''}`}
      aria-label={`Tamanho ${size}${isSelected ? ', selecionado' : ''}`}
      aria-pressed={isSelected}
      onClick={() => !isDisabled && onClick(size)}
      disabled={isDisabled}
    >
      {size}
    </button>
  );
};
