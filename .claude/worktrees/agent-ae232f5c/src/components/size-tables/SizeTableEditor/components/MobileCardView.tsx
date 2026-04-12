// =====================================================
// COMPONENTE: MobileCardView
// Visualização mobile em formato de cards
// =====================================================

import { useCallback, memo } from 'react';
import { FiPlus, FiTrash2, FiChevronDown, FiChevronUp } from 'react-icons/fi';
import { useState } from 'react';
import type { SizeRow as SizeRowType, MeasurementColumn, MeasurementValue, ValidationError } from '../../../../lib/size-tables/types';
import styles from '../SizeTableEditor.module.css';

export interface MobileCardViewProps {
  rows: SizeRowType[];
  columns: MeasurementColumn[];
  onRowNameChange: (rowId: string, name: string) => void;
  onMeasurementChange: (rowId: string, columnId: string, value: MeasurementValue) => void;
  onAddRow: () => void;
  onRemoveRow: (rowId: string) => void;
  onColumnNameChange: (columnId: string, name: string) => void;
  onAddColumn: () => void;
  onRemoveColumn: (columnId: string) => void;
  errors?: ValidationError[];
  disabled?: boolean;
}

export const MobileCardView = memo(function MobileCardView({
  rows,
  columns,
  onRowNameChange,
  onMeasurementChange,
  onAddRow,
  onRemoveRow,
  onColumnNameChange,
  onAddColumn,
  onRemoveColumn,
  errors = [],
  disabled = false,
}: MobileCardViewProps) {
  
  const [expandedRows, setExpandedRows] = useState<Set<string>>(new Set(rows.map(r => r.id)));
  const [showColumnEditor, setShowColumnEditor] = useState(false);

  const toggleRow = useCallback((rowId: string) => {
    setExpandedRows(prev => {
      const newSet = new Set(prev);
      if (newSet.has(rowId)) {
        newSet.delete(rowId);
      } else {
        newSet.add(rowId);
      }
      return newSet;
    });
  }, []);

  const getRowErrors = useCallback((rowId: string) => {
    return errors.filter(e => e.rowId === rowId);
  }, [errors]);

  const getCellError = useCallback((rowId: string, columnId: string, field: 'min' | 'max') => {
    return errors.find(e => e.rowId === rowId && e.columnId === columnId && e.field === field);
  }, [errors]);

  return (
    <div className={styles.mobileContainer}>
      {/* Editor de Medidas (colunas) */}
      <div className={styles.mobileColumnEditor}>
        <button
          type="button"
          className={styles.mobileColumnEditorToggle}
          onClick={() => setShowColumnEditor(!showColumnEditor)}
        >
          <span>Medidas ({columns.length})</span>
          {showColumnEditor ? <FiChevronUp size={16} /> : <FiChevronDown size={16} />}
        </button>

        {showColumnEditor && (
          <div className={styles.mobileColumnList}>
            {columns.map((column) => (
              <div key={column.id} className={styles.mobileColumnItem}>
                <input
                  type="text"
                  className={styles.mobileColumnInput}
                  value={column.name}
                  onChange={(e) => onColumnNameChange(column.id, e.target.value)}
                  placeholder="Nome da medida"
                  disabled={disabled}
                />
                {columns.length > 1 && (
                  <button
                    type="button"
                    className={styles.mobileColumnRemove}
                    onClick={() => onRemoveColumn(column.id)}
                    disabled={disabled}
                    aria-label="Remover medida"
                  >
                    <FiTrash2 size={16} />
                  </button>
                )}
              </div>
            ))}
            <button
              type="button"
              className={styles.mobileAddColumn}
              onClick={onAddColumn}
              disabled={disabled}
            >
              <FiPlus size={16} />
              <span>Nova Medida</span>
            </button>
          </div>
        )}
      </div>

      {/* Cards de Tamanhos */}
      <div className={styles.mobileCards}>
        {rows.map((row, index) => {
          const rowErrors = getRowErrors(row.id);
          const isExpanded = expandedRows.has(row.id);
          const hasErrors = rowErrors.length > 0;

          return (
            <div
              key={row.id}
              className={`${styles.mobileCard} ${hasErrors ? styles.mobileCardError : ''}`}
            >
              {/* Header do Card */}
              <div className={styles.mobileCardHeader}>
                <button
                  type="button"
                  className={styles.mobileCardToggle}
                  onClick={() => toggleRow(row.id)}
                >
                  {isExpanded ? <FiChevronUp size={18} /> : <FiChevronDown size={18} />}
                </button>

                <input
                  type="text"
                  className={`${styles.mobileCardTitle} ${hasErrors ? styles.inputError : ''}`}
                  value={row.name}
                  onChange={(e) => onRowNameChange(row.id, e.target.value)}
                  placeholder={`Tamanho ${index + 1}`}
                  disabled={disabled}
                />

                {rows.length > 1 && (
                  <button
                    type="button"
                    className={styles.mobileCardRemove}
                    onClick={() => onRemoveRow(row.id)}
                    disabled={disabled}
                    aria-label="Remover tamanho"
                  >
                    <FiTrash2 size={16} />
                  </button>
                )}
              </div>

              {/* Conteúdo Expandido */}
              {isExpanded && (
                <div className={styles.mobileCardContent}>
                  {columns.map((column) => {
                    const value = row.measurements[column.id] || {};
                    const minError = getCellError(row.id, column.id, 'min');
                    const maxError = getCellError(row.id, column.id, 'max');

                    return (
                      <div key={column.id} className={styles.mobileMeasurement}>
                        <label className={styles.mobileMeasurementLabel}>
                          {column.name}
                        </label>
                        <div className={styles.mobileMeasurementInputs}>
                          <input
                            type="number"
                            className={`${styles.mobileMeasurementInput} ${minError ? styles.inputError : ''}`}
                            value={value.min ?? ''}
                            onChange={(e) => {
                              const newValue = e.target.value === '' ? undefined : parseFloat(e.target.value);
                              onMeasurementChange(row.id, column.id, { ...value, min: newValue });
                            }}
                            placeholder="Min"
                            disabled={disabled}
                            step="0.1"
                            min="0"
                          />
                          <span className={styles.mobileMeasurementSeparator}>-</span>
                          <input
                            type="number"
                            className={`${styles.mobileMeasurementInput} ${maxError ? styles.inputError : ''}`}
                            value={value.max ?? ''}
                            onChange={(e) => {
                              const newValue = e.target.value === '' ? undefined : parseFloat(e.target.value);
                              onMeasurementChange(row.id, column.id, { ...value, max: newValue });
                            }}
                            placeholder="Max"
                            disabled={disabled}
                            step="0.1"
                            min="0"
                          />
                          <span className={styles.mobileMeasurementUnit}>cm</span>
                        </div>
                        {(minError || maxError) && (
                          <div className={styles.mobileMeasurementError}>
                            {minError?.message || maxError?.message}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          );
        })}

        {/* Botão Adicionar Tamanho */}
        <button
          type="button"
          className={styles.mobileAddCard}
          onClick={onAddRow}
          disabled={disabled}
        >
          <FiPlus size={20} />
          <span>Adicionar Tamanho</span>
        </button>
      </div>
    </div>
  );
});

export default MobileCardView;
