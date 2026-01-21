// =====================================================
// COMPONENTE: SizeRow
// Linha de tamanho com nome editável e células de medidas
// =====================================================

import { useCallback, memo } from 'react';
import { FiTrash2 } from 'react-icons/fi';
import type { SizeRow as SizeRowType, MeasurementColumn, MeasurementValue, ValidationError } from '../../../../lib/size-tables/types';
import { MeasurementCell } from './MeasurementCell';
import styles from '../SizeTableEditor.module.css';

export interface SizeRowProps {
  row: SizeRowType;
  columns: MeasurementColumn[];
  rowIndex: number;
  totalRows: number;
  onNameChange: (name: string) => void;
  onMeasurementChange: (columnId: string, value: MeasurementValue) => void;
  onRemove: () => void;
  errors?: ValidationError[];
  disabled?: boolean;
  canRemove?: boolean;
}

export const SizeRow = memo(function SizeRow({
  row,
  columns,
  rowIndex,
  totalRows,
  onNameChange,
  onMeasurementChange,
  onRemove,
  errors = [],
  disabled = false,
  canRemove = true,
}: SizeRowProps) {
  
  const handleNameChange = useCallback((e: React.ChangeEvent<HTMLInputElement>) => {
    onNameChange(e.target.value);
  }, [onNameChange]);

  // Verificar se há erro no nome do tamanho
  const nameError = errors.find(e => e.field === 'size' && e.rowId === row.id);
  const hasNameError = !!nameError;

  // Função para verificar erro em uma célula específica
  const getCellErrors = useCallback((columnId: string) => {
    return {
      hasMinError: errors.some(e => e.rowId === row.id && e.columnId === columnId && e.field === 'min'),
      hasMaxError: errors.some(e => e.rowId === row.id && e.columnId === columnId && e.field === 'max'),
      minErrorMessage: errors.find(e => e.rowId === row.id && e.columnId === columnId && e.field === 'min')?.message,
      maxErrorMessage: errors.find(e => e.rowId === row.id && e.columnId === columnId && e.field === 'max')?.message,
    };
  }, [errors, row.id]);

  return (
    <tr className={`${styles.sizeRow} ${hasNameError ? styles.rowError : ''}`}>
      {/* Coluna do nome do tamanho */}
      <td className={styles.sizeNameCell}>
        <input
          type="text"
          className={`${styles.sizeNameInput} ${hasNameError ? styles.inputError : ''}`}
          value={row.name}
          onChange={handleNameChange}
          placeholder="Ex: PP, M, 42..."
          disabled={disabled}
          maxLength={20}
          title={nameError?.message || 'Nome do tamanho'}
        />
      </td>

      {/* Células de medidas */}
      {columns.map((column, colIndex) => {
        const cellErrors = getCellErrors(column.id);
        const measurementValue = row.measurements[column.id] || {};

        // Calcular tabIndex para navegação vertical:
        // Primeiro todos os MIN de uma medida (todas as linhas), depois todos os MAX da mesma medida
        // Fórmula: (colIndex * totalRows * 2) + (rowIndex * 2) + offset
        // MIN: (colIndex * totalRows * 2) + (rowIndex * 2) + 100
        // MAX: (colIndex * totalRows * 2) + (rowIndex * 2) + 1 + 100
        const baseTabIndex = (colIndex * totalRows * 2) + (rowIndex * 2) + 100;

        return (
          <td key={column.id} className={styles.measurementCellWrapper}>
            <MeasurementCell
              value={measurementValue}
              onChange={(value) => onMeasurementChange(column.id, value)}
              hasMinError={cellErrors.hasMinError}
              hasMaxError={cellErrors.hasMaxError}
              minErrorMessage={cellErrors.minErrorMessage}
              maxErrorMessage={cellErrors.maxErrorMessage}
              disabled={disabled}
              tabIndex={baseTabIndex}
            />
          </td>
        );
      })}

      {/* Coluna de ações */}
      <td className={styles.actionsCell}>
        {canRemove && (
          <button
            type="button"
            className={styles.removeRowButton}
            onClick={onRemove}
            disabled={disabled}
            title="Remover tamanho"
            aria-label="Remover tamanho"
          >
            <FiTrash2 size={16} />
          </button>
        )}
      </td>
    </tr>
  );
});

export default SizeRow;
