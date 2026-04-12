// =====================================================
// COMPONENTE: MeasurementCell
// Célula com inputs Min/Max para uma medida
// =====================================================

import { useCallback, memo, useRef, useEffect } from 'react';
import type { MeasurementValue } from '../../../../lib/size-tables/types';
import { parseMeasurementInput } from '../../../../lib/size-tables/utils/helpers';
import styles from '../SizeTableEditor.module.css';

export interface MeasurementCellProps {
  value: MeasurementValue;
  onChange: (value: MeasurementValue) => void;
  onMinChange?: (min: number | undefined) => void;
  onMaxChange?: (max: number | undefined) => void;
  hasMinError?: boolean;
  hasMaxError?: boolean;
  minErrorMessage?: string;
  maxErrorMessage?: string;
  disabled?: boolean;
  tabIndex?: number;
}

export const MeasurementCell = memo(function MeasurementCell({
  value,
  onChange,
  onMinChange,
  onMaxChange,
  hasMinError = false,
  hasMaxError = false,
  minErrorMessage,
  maxErrorMessage,
  disabled = false,
  tabIndex,
}: MeasurementCellProps) {
  const valueRef = useRef(value);
  useEffect(() => {
    valueRef.current = value;
  }, [value]);

  const handleMinChange = useCallback((e: React.ChangeEvent<HTMLInputElement>) => {
    const inputValue = e.target.value;
    const parsed = parseMeasurementInput(inputValue);
    if (onMinChange) {
      onMinChange(parsed);
    } else {
      onChange({ ...valueRef.current, min: parsed });
    }
  }, [onChange, onMinChange]);

  const handleMaxChange = useCallback((e: React.ChangeEvent<HTMLInputElement>) => {
    const inputValue = e.target.value;
    const parsed = parseMeasurementInput(inputValue);
    if (onMaxChange) {
      onMaxChange(parsed);
    } else {
      onChange({ ...valueRef.current, max: parsed });
    }
  }, [onChange, onMaxChange]);

  return (
    <div className={styles.measurementCell}>
      <div className={styles.inputGroup}>
        <input
          type="number"
          className={`${styles.measurementInput} ${hasMinError ? styles.inputError : ''}`}
          value={value.min ?? ''}
          onChange={handleMinChange}
          placeholder="Min"
          disabled={disabled}
          tabIndex={tabIndex}
          step="0.1"
          min="0"
          max="300"
          title={minErrorMessage || 'Valor mínimo'}
        />
        <span className={styles.inputSeparator}>-</span>
        <input
          type="number"
          className={`${styles.measurementInput} ${hasMaxError ? styles.inputError : ''}`}
          value={value.max ?? ''}
          onChange={handleMaxChange}
          placeholder="Max"
          disabled={disabled}
          tabIndex={tabIndex ? tabIndex + 1 : undefined}
          step="0.1"
          min="0"
          max="300"
          title={maxErrorMessage || 'Valor máximo'}
        />
      </div>
      {(hasMinError || hasMaxError) && (
        <div className={styles.cellError}>
          {minErrorMessage || maxErrorMessage}
        </div>
      )}
    </div>
  );
});

export default MeasurementCell;
