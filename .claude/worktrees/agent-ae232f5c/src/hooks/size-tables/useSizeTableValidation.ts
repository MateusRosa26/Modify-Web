// =====================================================
// HOOK: useSizeTableValidation
// Hook para validação em tempo real do editor de tabelas
// =====================================================

import { useMemo, useCallback } from 'react';
import type { 
  SizeTableEditorState, 
  ValidationResult, 
  ValidationError 
} from '../../lib/size-tables/types';
import { 
  validateEditorState, 
  validateForSave,
  hasValueError,
  getValueErrorMessage,
  hasRowError,
  hasColumnError,
  getRowErrors,
  getGeneralErrors
} from '../../lib/size-tables/utils/validators';

// ============================================
// TIPOS
// ============================================

export interface UseSizeTableValidationOptions {
  /** Validar automaticamente quando o estado mudar */
  autoValidate?: boolean;
  /** Modo de validação: 'realtime' para feedback instantâneo, 'onSave' para validação ao salvar */
  mode?: 'realtime' | 'onSave';
}

// ============================================
// HOOK
// ============================================

export function useSizeTableValidation(
  state: SizeTableEditorState,
  options: UseSizeTableValidationOptions = {}
) {
  const { autoValidate = true, mode = 'realtime' } = options;

  // ============================================
  // VALIDAÇÃO AUTOMÁTICA
  // ============================================

  const validationResult = useMemo((): ValidationResult => {
    if (!autoValidate) {
      return { isValid: true, errors: [] };
    }

    if (mode === 'onSave') {
      return validateForSave(state);
    }

    return validateEditorState(state);
  }, [state, autoValidate, mode]);

  // ============================================
  // VALIDAÇÃO MANUAL
  // ============================================

  /**
   * Valida o estado atual e retorna o resultado
   */
  const validate = useCallback((): ValidationResult => {
    return validateEditorState(state);
  }, [state]);

  /**
   * Valida para salvamento (mais rigoroso)
   */
  const validateBeforeSave = useCallback((): ValidationResult => {
    return validateForSave(state);
  }, [state]);

  // ============================================
  // HELPERS PARA VERIFICAR ERROS ESPECÍFICOS
  // ============================================

  /**
   * Verifica se uma célula específica tem erro
   */
  const cellHasError = useCallback((
    rowId: string, 
    columnId: string, 
    field?: 'min' | 'max'
  ): boolean => {
    return hasValueError(validationResult.errors, rowId, columnId, field);
  }, [validationResult.errors]);

  /**
   * Obtém a mensagem de erro de uma célula
   */
  const getCellErrorMessage = useCallback((
    rowId: string, 
    columnId: string, 
    field?: 'min' | 'max'
  ): string | undefined => {
    return getValueErrorMessage(validationResult.errors, rowId, columnId, field);
  }, [validationResult.errors]);

  /**
   * Verifica se uma linha tem algum erro
   */
  const rowHasError = useCallback((rowId: string): boolean => {
    return hasRowError(validationResult.errors, rowId);
  }, [validationResult.errors]);

  /**
   * Verifica se uma coluna tem algum erro
   */
  const columnHasError = useCallback((columnId: string): boolean => {
    return hasColumnError(validationResult.errors, columnId);
  }, [validationResult.errors]);

  /**
   * Obtém todos os erros de uma linha
   */
  const getErrorsForRow = useCallback((rowId: string): ValidationError[] => {
    return getRowErrors(validationResult.errors, rowId);
  }, [validationResult.errors]);

  /**
   * Obtém os erros gerais (não específicos de célula)
   */
  const generalErrors = useMemo((): ValidationError[] => {
    return getGeneralErrors(validationResult.errors);
  }, [validationResult.errors]);

  // ============================================
  // COMPUTED VALUES
  // ============================================

  const isValid = validationResult.isValid;
  const errors = validationResult.errors;
  const errorCount = errors.length;
  const hasErrors = errorCount > 0;

  // Agrupar erros por tipo
  const errorsByType = useMemo(() => {
    const grouped: Record<string, ValidationError[]> = {
      size: [],
      min: [],
      max: [],
      name: [],
      general: [],
    };

    errors.forEach(error => {
      if (grouped[error.field]) {
        grouped[error.field].push(error);
      }
    });

    return grouped;
  }, [errors]);

  // Primeira mensagem de erro (para exibição simples)
  const firstErrorMessage = useMemo((): string | undefined => {
    if (errors.length === 0) return undefined;
    return errors[0].message;
  }, [errors]);

  // ============================================
  // RETURN
  // ============================================

  return {
    // Estado da validação
    isValid,
    errors,
    errorCount,
    hasErrors,
    validationResult,
    
    // Erros agrupados
    errorsByType,
    generalErrors,
    firstErrorMessage,
    
    // Funções de validação manual
    validate,
    validateBeforeSave,
    
    // Helpers para verificar erros específicos
    cellHasError,
    getCellErrorMessage,
    rowHasError,
    columnHasError,
    getErrorsForRow,
  };
}

export type UseSizeTableValidationReturn = ReturnType<typeof useSizeTableValidation>;
