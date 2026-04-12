// =====================================================
// COMPONENTE: TableActions
// Botões de ação da tabela (adicionar, limpar, etc.)
// =====================================================

import { memo } from 'react';
import { FiPlus, FiTrash2, FiRefreshCw } from 'react-icons/fi';
import styles from '../SizeTableEditor.module.css';

export interface TableActionsProps {
  onAddRow: () => void;
  onClearAll: () => void;
  onResetDefaults?: () => void;
  disabled?: boolean;
  hasData?: boolean;
  showResetDefaults?: boolean;
  rowCount: number;
}

export const TableActions = memo(function TableActions({
  onAddRow,
  onClearAll,
  onResetDefaults,
  disabled = false,
  hasData = false,
  showResetDefaults = false,
  rowCount,
}: TableActionsProps) {
  
  return (
    <div className={styles.tableActions}>
      <div className={styles.actionsLeft}>
        <button
          type="button"
          className={styles.addRowButton}
          onClick={onAddRow}
          disabled={disabled}
        >
          <FiPlus size={16} />
          <span>Adicionar Tamanho</span>
        </button>
      </div>

      <div className={styles.actionsRight}>
        {showResetDefaults && onResetDefaults && (
          <button
            type="button"
            className={styles.resetButton}
            onClick={onResetDefaults}
            disabled={disabled}
            title="Restaurar valores padrão"
          >
            <FiRefreshCw size={16} />
            <span>Restaurar Padrão</span>
          </button>
        )}

        {hasData && (
          <button
            type="button"
            className={styles.clearButton}
            onClick={onClearAll}
            disabled={disabled}
            title="Limpar toda a tabela"
          >
            <FiTrash2 size={16} />
            <span>Limpar Tabela</span>
          </button>
        )}
      </div>

      {rowCount > 0 && (
        <div className={styles.rowCount}>
          {rowCount} {rowCount === 1 ? 'tamanho' : 'tamanhos'}
        </div>
      )}
    </div>
  );
});

export default TableActions;
