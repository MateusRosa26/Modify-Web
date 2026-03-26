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

  // Estados para modais de confirmação
  const [showClearModal, setShowClearModal] = useState(false);
  const [showResetModal, setShowResetModal] = useState(false);

  // ============================================
  // EFEITOS
  // ============================================

  // Ref para rastrear a última versão do initialState aplicada
  const lastAppliedInitialStateRef = useRef<string | null>(null);
  const stateRef = useRef(state);
  // Ref para actions — evita que mudanças internas de referência disparem o effect de sincronização
  const actionsRef = useRef(actions);

  // Atualizar refs quando mudam
  useEffect(() => {
    stateRef.current = state;
  }, [state]);
  actionsRef.current = actions;

  // Sincronizar com initialState só quando o pai envia dados que ainda não temos (template, edição).
  // Não sobrescrever quando só mudou conteúdo ou quando nós estamos à frente — evita digitar 2x.
  // IMPORTANTE: Dependência apenas em initialState, NÃO em actions. O objeto actions muda de
  // referência a cada render interno (porque options é recriado), o que fazia este effect disparar
  // após cada dispatch (ex: REMOVE_ROW), restaurando o estado anterior antes do pai atualizar.
  useEffect(() => {
    if (initialState && initialState.columns.length > 0 && initialState.rows.length > 0) {
      const current = stateRef.current;
      const currentRowIds = new Set(current.rows.map(r => r.id));
      const currentColIds = new Set(current.columns.map(c => c.id));
      const initialRowIds = new Set(initialState.rows.map(r => r.id));
      const initialColIds = new Set(initialState.columns.map(c => c.id));

      const parentHasRowsWeDontHave = [...initialRowIds].some(id => !currentRowIds.has(id));
      const parentHasColsWeDontHave = [...initialColIds].some(id => !currentColIds.has(id));
      const weHaveRowsParentDoesnt = [...currentRowIds].some(id => !initialRowIds.has(id));
      const weHaveColsParentDoesnt = [...currentColIds].some(id => !initialColIds.has(id));

      const stateSignature = JSON.stringify({
        columns: initialState.columns.map(c => ({ id: c.id, name: c.name })),
        rows: initialState.rows.map(r => ({
          id: r.id,
          name: r.name,
          measurements: r.measurements
        }))
      });
      const alreadyApplied = stateSignature === lastAppliedInitialStateRef.current;

      const isEmpty = current.rows.length === 0 && current.columns.length === 0;
      const parentSentNewData = parentHasRowsWeDontHave || parentHasColsWeDontHave;
      const weAreAhead = weHaveRowsParentDoesnt || weHaveColsParentDoesnt;

      const shouldApply =
        !alreadyApplied &&
        (isEmpty || (parentSentNewData && !weAreAhead));

      if (shouldApply) {
        lastAppliedInitialStateRef.current = stateSignature;
        actionsRef.current.setState(initialState);
      }
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialState]);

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
    setShowClearModal(true);
  }, []);

  const handleResetDefaults = useCallback(() => {
    setShowResetModal(true);
  }, []);

  const confirmClearAll = useCallback(() => {
    actions.clearAll();
    setShowClearModal(false);
  }, [actions]);

  const confirmResetDefaults = useCallback(() => {
    actions.loadDefaults(defaultEditorState);
    setShowResetModal(false);
  }, [actions, defaultEditorState]);

  const cancelClearAll = useCallback(() => {
    setShowClearModal(false);
  }, []);

  const cancelResetDefaults = useCallback(() => {
    setShowResetModal(false);
  }, []);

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

      {/* Modal de Confirmação - Limpar Tabela */}
      {showClearModal && (
        <div 
          className="modal-overlay"
          onMouseDown={(e) => { if (e.target === e.currentTarget) cancelClearAll(); }}
          style={{
            position: 'fixed',
            top: 0,
            left: 0,
            right: 0,
            bottom: 0,
            background: 'rgba(0, 0, 0, 0.5)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            zIndex: 1000,
            padding: '1rem'
          }}
        >
          <div 
            className="modal-content"
            onMouseDown={(e) => e.stopPropagation()}
            style={{
              background: '#fff',
              borderRadius: '12px',
              width: '100%',
              maxWidth: '450px',
              maxHeight: '90vh',
              overflowY: 'auto',
              boxShadow: '0 20px 25px -5px rgba(0, 0, 0, 0.1)'
            }}
          >
            <div className="modal-header" style={{
              padding: '1.5rem',
              borderBottom: '1px solid #e5e7eb',
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center'
            }}>
              <h3 style={{
                fontSize: '1.25rem',
                fontWeight: 600,
                color: '#1a1a1a',
                margin: 0
              }}>Confirmar Limpeza</h3>
              <button 
                className="modal-close" 
                onClick={cancelClearAll}
                type="button"
                aria-label="Fechar modal"
                style={{
                  background: 'none',
                  border: 'none',
                  fontSize: '1.5rem',
                  color: '#6b7280',
                  cursor: 'pointer',
                  padding: 0,
                  width: '32px',
                  height: '32px',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  borderRadius: '6px',
                  transition: 'all 0.2s ease',
                  lineHeight: 1
                }}
                onMouseEnter={(e) => {
                  e.currentTarget.style.background = '#f3f4f6';
                  e.currentTarget.style.color = '#374151';
                }}
                onMouseLeave={(e) => {
                  e.currentTarget.style.background = 'none';
                  e.currentTarget.style.color = '#6b7280';
                }}
              >
                ×
              </button>
            </div>
            <div className="modal-body" style={{
              padding: '1.5rem'
            }}>
              <p style={{ 
                fontSize: '1rem', 
                color: '#374151', 
                lineHeight: '1.6',
                margin: '0 0 1.5rem 0'
              }}>
                Tem certeza que deseja limpar toda a tabela? Esta ação não pode ser desfeita.
              </p>
              <div className="modal-actions" style={{ 
                display: 'flex', 
                gap: '0.75rem', 
                justifyContent: 'flex-end',
                marginTop: '1.5rem',
                paddingTop: '1.5rem',
                borderTop: '1px solid #e5e7eb'
              }}>
                <button
                  type="button"
                  className="btn-outline"
                  onClick={cancelClearAll}
                  style={{
                    padding: '0.5rem 0.875rem',
                    borderRadius: '6px',
                    fontSize: '0.875rem',
                    fontWeight: 500,
                    cursor: 'pointer',
                    transition: 'all 0.2s ease',
                    border: '1.5px solid #d1d5db',
                    background: '#fff',
                    color: '#374151',
                    display: 'inline-flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: '0.5rem',
                    height: '36px'
                  }}
                  onMouseEnter={(e) => {
                    e.currentTarget.style.background = '#f9fafb';
                    e.currentTarget.style.borderColor = '#9ca3af';
                  }}
                  onMouseLeave={(e) => {
                    e.currentTarget.style.background = '#fff';
                    e.currentTarget.style.borderColor = '#d1d5db';
                  }}
                >
                  Cancelar
                </button>
                <button
                  type="button"
                  className="btn-danger"
                  onClick={confirmClearAll}
                  style={{
                    padding: '0.5rem 0.875rem',
                    borderRadius: '6px',
                    fontSize: '0.875rem',
                    fontWeight: 500,
                    cursor: 'pointer',
                    transition: 'all 0.2s ease',
                    border: '1.5px solid #dc2626',
                    background: '#dc2626',
                    color: '#fff',
                    display: 'inline-flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: '0.5rem',
                    height: '36px'
                  }}
                  onMouseEnter={(e) => {
                    e.currentTarget.style.background = '#b91c1c';
                    e.currentTarget.style.borderColor = '#b91c1c';
                  }}
                  onMouseLeave={(e) => {
                    e.currentTarget.style.background = '#dc2626';
                    e.currentTarget.style.borderColor = '#dc2626';
                  }}
                >
                  Limpar Tabela
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Modal de Confirmação - Restaurar Padrão */}
      {showResetModal && (
        <div 
          className="modal-overlay"
          onMouseDown={(e) => { if (e.target === e.currentTarget) cancelResetDefaults(); }}
          style={{
            position: 'fixed',
            top: 0,
            left: 0,
            right: 0,
            bottom: 0,
            background: 'rgba(0, 0, 0, 0.5)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            zIndex: 1000,
            padding: '1rem'
          }}
        >
          <div 
            className="modal-content"
            onMouseDown={(e) => e.stopPropagation()}
            style={{
              background: '#fff',
              borderRadius: '12px',
              width: '100%',
              maxWidth: '450px',
              maxHeight: '90vh',
              overflowY: 'auto',
              boxShadow: '0 20px 25px -5px rgba(0, 0, 0, 0.1)'
            }}
          >
            <div className="modal-header" style={{
              padding: '1.5rem',
              borderBottom: '1px solid #e5e7eb',
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center'
            }}>
              <h3 style={{
                fontSize: '1.25rem',
                fontWeight: 600,
                color: '#1a1a1a',
                margin: 0
              }}>Restaurar Valores Padrão</h3>
              <button 
                className="modal-close" 
                onClick={cancelResetDefaults}
                type="button"
                aria-label="Fechar modal"
                style={{
                  background: 'none',
                  border: 'none',
                  fontSize: '1.5rem',
                  color: '#6b7280',
                  cursor: 'pointer',
                  padding: 0,
                  width: '32px',
                  height: '32px',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  borderRadius: '6px',
                  transition: 'all 0.2s ease',
                  lineHeight: 1
                }}
                onMouseEnter={(e) => {
                  e.currentTarget.style.background = '#f3f4f6';
                  e.currentTarget.style.color = '#374151';
                }}
                onMouseLeave={(e) => {
                  e.currentTarget.style.background = 'none';
                  e.currentTarget.style.color = '#6b7280';
                }}
              >
                ×
              </button>
            </div>
            <div className="modal-body" style={{
              padding: '1.5rem'
            }}>
              <p style={{ 
                fontSize: '1rem', 
                color: '#374151', 
                lineHeight: '1.6',
                margin: '0 0 1.5rem 0'
              }}>
                Tem certeza que deseja restaurar os valores padrão? Todos os dados atuais serão substituídos.
              </p>
              <div className="modal-actions" style={{ 
                display: 'flex', 
                gap: '0.75rem', 
                justifyContent: 'flex-end',
                marginTop: '1.5rem',
                paddingTop: '1.5rem',
                borderTop: '1px solid #e5e7eb'
              }}>
                <button
                  type="button"
                  className="btn-outline"
                  onClick={cancelResetDefaults}
                  style={{
                    padding: '0.5rem 0.875rem',
                    borderRadius: '6px',
                    fontSize: '0.875rem',
                    fontWeight: 500,
                    cursor: 'pointer',
                    transition: 'all 0.2s ease',
                    border: '1.5px solid #d1d5db',
                    background: '#fff',
                    color: '#374151',
                    display: 'inline-flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: '0.5rem',
                    height: '36px'
                  }}
                  onMouseEnter={(e) => {
                    e.currentTarget.style.background = '#f9fafb';
                    e.currentTarget.style.borderColor = '#9ca3af';
                  }}
                  onMouseLeave={(e) => {
                    e.currentTarget.style.background = '#fff';
                    e.currentTarget.style.borderColor = '#d1d5db';
                  }}
                >
                  Cancelar
                </button>
                <button
                  type="button"
                  className="btn-primary"
                  onClick={confirmResetDefaults}
                  style={{
                    padding: '0.5rem 0.875rem',
                    borderRadius: '6px',
                    fontSize: '0.875rem',
                    fontWeight: 500,
                    cursor: 'pointer',
                    transition: 'all 0.2s ease',
                    border: '1.5px solid #E6A57E',
                    background: '#E6A57E',
                    color: '#fff',
                    display: 'inline-flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: '0.5rem',
                    height: '36px'
                  }}
                  onMouseEnter={(e) => {
                    e.currentTarget.style.background = '#d4946e';
                    e.currentTarget.style.borderColor = '#d4946e';
                  }}
                  onMouseLeave={(e) => {
                    e.currentTarget.style.background = '#E6A57E';
                    e.currentTarget.style.borderColor = '#E6A57E';
                  }}
                >
                  Restaurar
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default SizeTableEditor;
