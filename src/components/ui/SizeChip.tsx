import React from 'react';
import './ui-chips.css';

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
      className={`size-chip ${isSelected ? 'size-chip--selected' : ''} ${isDisabled ? 'size-chip--disabled' : ''}`}
      aria-label={`Tamanho ${size}${isSelected ? ', selecionado' : ''}`}
      aria-pressed={isSelected}
      onClick={() => !isDisabled && onClick(size)}
      disabled={isDisabled}
    >
      {size}
    </button>
  );
};
