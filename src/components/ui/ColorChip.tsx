import React from 'react';
import s from './ui-chips.module.css';

interface ColorChipProps {
  id: string;
  hexCode: string;
  displayName: string;
  isSelected: boolean;
  onClick: (id: string) => void;
  isDeletable?: boolean;
  onDelete?: (id: string) => void;
  isDisabled?: boolean;
}

export const ColorChip: React.FC<ColorChipProps> = ({
  id,
  hexCode,
  displayName,
  isSelected,
  onClick,
  isDeletable = false,
  onDelete,
  isDisabled = false,
}) => {
  return (
    <div className={s['color-chip-wrapper']}>
      <button
        type="button"
        className={`${s['color-chip']} ${isSelected ? s['color-chip--selected'] : ''} ${isDisabled ? s['color-chip--disabled'] : ''}`}
        style={{ backgroundColor: hexCode }}
        title={displayName}
        aria-label={`${isSelected ? 'Remover' : 'Selecionar'} ${displayName}`}
        aria-pressed={isSelected}
        onClick={() => !isDisabled && onClick(id)}
        disabled={isDisabled}
      >
        {isSelected && (
          <span className={s['color-chip__checkmark']} aria-hidden="true">✓</span>
        )}
      </button>
      {isDeletable && onDelete && (
        <button
          type="button"
          className={s['color-chip__delete']}
          aria-label={`Remover ${displayName}`}
          onClick={(e) => { e.stopPropagation(); onDelete(id); }}
        >
          ×
        </button>
      )}
      <span className={s['color-chip__name']}>{displayName}</span>
    </div>
  );
};
