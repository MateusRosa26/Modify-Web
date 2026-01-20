// =====================================================
// COMPONENTE: SizeTableEditor
// Editor de tabela de tamanhos estilo planilha
// =====================================================

import { useCallback, useEffect, useState, useRef } from 'react';
import { FiGrid, FiAlertCircle } from 'react-icons/fi';
import type { SizeTableEditorState, Gender, ValidationError } from '../../../lib/size-tables/types';
import { useSizeTableEditor } from '../../../hooks/size-tables/useSizeTableEditor';
import { useSizeTableDefaults } from '../../../hooks/size-tables/useSizeTableDefaults';
import { useSizeTableValidation } from '../../../hooks/size-tables/useSizeTableValidation';
import { TableHeader } from './components/TableHeader';
import { SizeRow } from './components/SizeRow';
import { TableActions } from './components/TableActions';
import { MobileCardView } from './components/MobileCardView';
import styles from './SizeTableEditor.module.css';

// Hook para detectar mobile
function useIsMobile(breakpoint = 640) {
  const [isMobile, setIsMobile] = useState(false);

  useEffect(() => {
    const checkMobile = () => {
      setIsMobile(window.innerWidth <= breakpoint);
    };

    checkMobile();
    window.addEventListener('resize', checkMobile);
    return () => window.removeEventListener('resize', checkMobile);
  }, [breakpoint]);

  return isMobile;
}

// ============================================
// TIPOS
// ============================================

export interface SizeTableEditorProps {
  /** Estado inicial do editor */
  initialState?: SizeTableEditorState;
  /** Categoria do produto (para carregar defaults) */
  categoryName?: string;
  /** Subcategoria do produto (para carregar defaults) */
  subcategoryName?: string;
  /** Gêneros selecionados (para carregar defaults) */
  genders?: Gender[];
  /** Callback quando o estado muda */
  onStateChange?: (state: SizeTableEditorState) => void;
  /** Callback quando a validação muda */
  onValidationChange?: (isValid: boolean, errors: ValidationError[]) => void;
  /** Desabilita edição */
  disabled?: boolean;
  /** Carregar defaults automaticamente ao montar */
  autoLoadDefaults?: boolean;
}

// ============================================
// COMPONENTE
// ============================================

export function SizeTableEditor({
  initialState,
  categoryName,
  subcategoryName,
  genders = [],
  onStateChange,
  onValidationChange,
  disabled = false,
  autoLoadDefaults = true,
}: SizeTableEditorProps) {
  
  // ============================================
  // HOOKS
  // ============================================

  const isMobile = useIsMobile();

  const {
    state,
    actions,
    computed,
  } = useSizeTableEditor({
    initialState,
    onChange: onStateChange,
  });

  const {
    defaultEditorState,
    hasDefaults,
  } = useSizeTableDefaults({
    categoryName,
    subcategoryName,
    genders,
  });

  const {
    isValid,
    errors,
    generalErrors,
    getErrorsForRow,
  } = useSizeTableValidation(state);

  // ============================================
  // EFEITOS
  // ============================================

  // Ref para rastrear a última versão do initialState aplicada
  const lastAppliedInitialStateRef = useRef<string | null>(null);

  // Sincronizar com initialState quando ele muda externamente (do componente pai)
  useEffect(() => {
    if (initialState && initialState.columns.length > 0 && initialState.rows.length > 0) {
      // Criar uma "assinatura" simples do estado para comparação
      const stateSignature = `${initialState.columns.length}-${initialState.rows.length}-${initialState.rows.map(r => r.name).join(',')}`;
      
      // Só aplicar se for diferente do último aplicado
      if (stateSignature !== lastAppliedInitialStateRef.current) {
        lastAppliedInitialStateRef.current = stateSignature;
        actions.setState(initialState);
      }
    }
  }, [initialState, actions]);

  // Carregar defaults automaticamente
  useEffect(() => {
    if (autoLoadDefaults && hasDefaults && computed.isEmpty && !initialState) {
      actions.loadDefaults(defaultEditorState);
    }
  }, [autoLoadDefaults, hasDefaults, computed.isEmpty, initialState, defaultEditorState, actions]);

  // Notificar mudanças de validação
  useEffect(() => {
    onValidationChange?.(isValid, errors);
  }, [isValid, errors, onValidationChange]);

  // ============================================
  // HANDLERS
  // ============================================

  const handleAddRow = useCallback(() => {
    actions.addRow();
  }, [actions]);

  const handleAddColumn = useCallback(() => {
    actions.addColumn();
  }, [actions]);

  const handleClearAll = useCallback(() => {
    if (window.confirm('Tem certeza que deseja limpar toda a tabela?')) {
      actions.clearAll();
    }
  }, [actions]);

  const handleResetDefaults = useCallback(() => {
    if (window.confirm('Tem certeza que deseja restaurar os valores padrão?')) {
      actions.loadDefaults(defaultEditorState);
    }
  }, [actions, defaultEditorState]);

  // ============================================
  // RENDER: Estado vazio
  // ============================================

  if (computed.isEmpty && !hasDefaults) {
    return (
      <div className={styles.editorContainer}>
        <div className={styles.emptyState}>
          <FiGrid size={48} className={styles.emptyStateIcon} />
          <h3 className={styles.emptyStateTitle}>
            Nenhum tamanho definido
          </h3>
          <p className={styles.emptyStateDescription}>
            Comece adicionando tamanhos e medidas para criar sua tabela.
          </p>
          <button
            type="button"
            className={styles.emptyStateButton}
            onClick={handleAddRow}
            disabled={disabled}
          >
            Adicionar Primeiro Tamanho
          </button>
        </div>
      </div>
    );
  }

  // ============================================
  // RENDER: Tabela
  // ============================================

  return (
    <div className={styles.editorContainer}>
      {/* Erros gerais */}
      {generalErrors.length > 0 && (
        <div className={styles.generalErrors}>
          {generalErrors.map((error, index) => (
            <div key={index} className={styles.generalError}>
              <FiAlertCircle size={16} className={styles.generalErrorIcon} />
              <span>{error.message}</span>
            </div>
          ))}
        </div>
      )}

      {/* Tabela Desktop / Cards Mobile */}
      {(state.columns.length > 0 || state.rows.length > 0) && (
        <>
          {/* Visualização Desktop: Tabela */}
          {!isMobile && (
            <div className={styles.tableContainer}>
              <table className={styles.table}>
                <TableHeader
                  columns={state.columns}
                  onColumnNameChange={actions.updateColumnName}
                  onColumnRemove={actions.removeColumn}
                  onColumnAdd={handleAddColumn}
                  errors={errors}
                  disabled={disabled}
                  canRemoveColumns={state.columns.length > 1}
                />
                
                <tbody>
                  {state.rows.map((row, rowIndex) => (
                    <SizeRow
                      key={row.id}
                      row={row}
                      columns={state.columns}
                      rowIndex={rowIndex}
                      totalRows={state.rows.length}
                      onNameChange={(name) => actions.updateRowName(row.id, name)}
                      onMeasurementChange={(columnId, value) => 
                        actions.updateMeasurement(row.id, columnId, value)
                      }
                      onRemove={() => actions.removeRow(row.id)}
                      errors={getErrorsForRow(row.id)}
                      disabled={disabled}
                      canRemove={state.rows.length > 1}
                    />
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {/* Visualização Mobile: Cards */}
          {isMobile && (
            <MobileCardView
              rows={state.rows}
              columns={state.columns}
              onRowNameChange={(rowId, name) => actions.updateRowName(rowId, name)}
              onMeasurementChange={(rowId, columnId, value) => 
                actions.updateMeasurement(rowId, columnId, value)
              }
              onAddRow={handleAddRow}
              onRemoveRow={(rowId) => actions.removeRow(rowId)}
              onColumnNameChange={actions.updateColumnName}
              onAddColumn={handleAddColumn}
              onRemoveColumn={actions.removeColumn}
              errors={errors}
              disabled={disabled}
            />
          )}
        </>
      )}

      {/* Se não tem colunas/linhas mas tem defaults, mostrar estado vazio */}
      {state.columns.length === 0 && state.rows.length === 0 && hasDefaults && (
        <div className={styles.emptyState}>
          <FiGrid size={48} className={styles.emptyStateIcon} />
          <h3 className={styles.emptyStateTitle}>
            Tabela vazia
          </h3>
          <p className={styles.emptyStateDescription}>
            A tabela foi limpa. Você pode restaurar os valores padrão ou começar do zero.
          </p>
          <div style={{ display: 'flex', gap: '12px', flexWrap: 'wrap', justifyContent: 'center' }}>
            <button
              type="button"
              className={styles.emptyStateButton}
              onClick={handleResetDefaults}
              disabled={disabled}
            >
              Restaurar Padrão
            </button>
            <button
              type="button"
              className={styles.addRowButton}
              onClick={handleAddRow}
              disabled={disabled}
            >
              Começar do Zero
            </button>
          </div>
        </div>
      )}

      {/* Ações (apenas desktop - mobile tem ações integradas nos cards) */}
      {(state.columns.length > 0 || state.rows.length > 0) && !isMobile && (
        <TableActions
          onAddRow={handleAddRow}
          onClearAll={handleClearAll}
          onResetDefaults={hasDefaults ? handleResetDefaults : undefined}
          disabled={disabled}
          hasData={computed.hasData}
          showResetDefaults={hasDefaults}
          rowCount={computed.rowCount}
        />
      )}

      {/* Ações Mobile (simplificadas) */}
      {(state.columns.length > 0 || state.rows.length > 0) && isMobile && (
        <div className={styles.tableActions}>
          {hasDefaults && (
            <button
              type="button"
              className={styles.resetButton}
              onClick={handleResetDefaults}
              disabled={disabled}
            >
              Restaurar Padrão
            </button>
          )}
          {computed.hasData && (
            <button
              type="button"
              className={styles.clearButton}
              onClick={handleClearAll}
              disabled={disabled}
            >
              Limpar Tabela
            </button>
          )}
        </div>
      )}
    </div>
  );
}

export default SizeTableEditor;
