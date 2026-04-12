// =====================================================
// COMPONENTE: TableHeader
// Cabeçalho da tabela com nomes das medidas editáveis
// =====================================================

import { useCallback, memo } from 'react';
import { FiX, FiPlus } from 'react-icons/fi';
import type { MeasurementColumn, ValidationError } from '../../../../lib/size-tables/types';
import styles from '../SizeTableEditor.module.css';

export interface TableHeaderProps {
  columns: MeasurementColumn[];
  onColumnNameChange: (columnId: string, name: string) => void;
  onColumnRemove: (columnId: string) => void;
  onColumnAdd: () => void;
  errors?: ValidationError[];
  disabled?: boolean;
  canRemoveColumns?: boolean;
}

export const TableHeader = memo(function TableHeader({
  columns,
  onColumnNameChange,
  onColumnRemove,
  onColumnAdd,
  errors = [],
  disabled = false,
  canRemoveColumns = true,
}: TableHeaderProps) {

  const handleNameChange = useCallback((columnId: string, e: React.ChangeEvent<HTMLInputElement>) => {
    onColumnNameChange(columnId, e.target.value);
  }, [onColumnNameChange]);

  // Verificar se uma coluna tem erro
  const getColumnError = useCallback((columnId: string) => {
    return errors.find(e => e.columnId === columnId && e.field === 'name');
  }, [errors]);

  return (
    <thead className={styles.tableHeader}>
      {/* Linha de nomes das medidas */}
      <tr>
        <th className={styles.sizeHeaderCell}>
          <span className={styles.headerLabel}>Tamanho</span>
        </th>
        
        {columns.map((column) => {
          const columnError = getColumnError(column.id);
          const hasError = !!columnError;

          return (
            <th key={column.id} className={styles.measurementHeaderCell}>
              <div className={styles.measurementHeader}>
                <input
                  type="text"
                  className={`${styles.measurementNameInput} ${hasError ? styles.inputError : ''}`}
                  value={column.name}
                  onChange={(e) => handleNameChange(column.id, e)}
                  placeholder="Nome da medida"
                  disabled={disabled}
                  maxLength={30}
                  title={columnError?.message || 'Nome da medida'}
                />
                {canRemoveColumns && columns.length > 1 && (
                  <button
                    type="button"
                    className={styles.removeColumnButton}
                    onClick={() => onColumnRemove(column.id)}
                    disabled={disabled}
                    title="Remover medida"
                    aria-label="Remover medida"
                  >
                    <FiX size={14} />
                  </button>
                )}
              </div>
            </th>
          );
        })}

        <th className={styles.actionsHeaderCell}>
          <button
            type="button"
            className={styles.addColumnButton}
            onClick={onColumnAdd}
            disabled={disabled}
            title="Adicionar medida"
            aria-label="Adicionar medida"
          >
            <FiPlus size={16} />
          </button>
        </th>
      </tr>

      {/* Linha de Min/Max */}
      <tr className={styles.minMaxRow}>
        <th className={styles.emptyCell}></th>
        {columns.map((column) => (
          <th key={`minmax-${column.id}`} className={styles.minMaxHeader}>
            <div className={styles.minMaxLabels}>
              <span>Min</span>
              <span>Max</span>
            </div>
          </th>
        ))}
        <th className={styles.emptyCell}></th>
      </tr>
    </thead>
  );
});

export default TableHeader;
