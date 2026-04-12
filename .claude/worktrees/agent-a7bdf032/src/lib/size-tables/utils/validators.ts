// =====================================================
// FUNÇÕES DE VALIDAÇÃO PARA TABELAS DE TAMANHO
// =====================================================

import type { 
  SizeTableEditorState, 
  ValidationResult, 
  ValidationError,
  MeasurementValue 
} from '../types';
import { VALIDATION } from '../constants';

// ============================================
// VALIDAÇÃO COMPLETA DO ESTADO
// ============================================

/**
 * Valida completamente o estado do editor
 * Retorna um objeto com isValid e array de erros
 */
export function validateEditorState(state: SizeTableEditorState): ValidationResult {
  const errors: ValidationError[] = [];

  // Validar que existe pelo menos um tamanho
  if (state.rows.length < VALIDATION.MIN_SIZES) {
    errors.push({
      field: 'general',
      message: 'É necessário pelo menos um tamanho na tabela',
    });
  }

  // Validar limite máximo de tamanhos
  if (state.rows.length > VALIDATION.MAX_SIZES) {
    errors.push({
      field: 'general',
      message: `Máximo de ${VALIDATION.MAX_SIZES} tamanhos permitidos`,
    });
  }

  // Validar limite máximo de medidas
  if (state.columns.length > VALIDATION.MAX_MEASUREMENTS) {
    errors.push({
      field: 'general',
      message: `Máximo de ${VALIDATION.MAX_MEASUREMENTS} medidas permitidas`,
    });
  }

  // Coletar nomes de tamanhos para verificar duplicatas
  const sizeNames = new Map<string, string[]>(); // nome normalizado → [rowIds]

  // Validar cada linha
  state.rows.forEach(row => {
    // Validar nome do tamanho não vazio
    if (!row.name || row.name.trim() === '') {
      errors.push({
        rowId: row.id,
        field: 'size',
        message: 'Nome do tamanho não pode ser vazio',
      });
    } else {
      // Verificar duplicatas (case-insensitive)
      const normalizedName = row.name.trim().toLowerCase();
      if (!sizeNames.has(normalizedName)) {
        sizeNames.set(normalizedName, []);
      }
      sizeNames.get(normalizedName)!.push(row.id);

      // Validar comprimento do nome
      if (row.name.length > VALIDATION.SIZE_NAME_MAX_LENGTH) {
        errors.push({
          rowId: row.id,
          field: 'size',
          message: `Nome do tamanho muito longo (máx. ${VALIDATION.SIZE_NAME_MAX_LENGTH} caracteres)`,
        });
      }
    }

    // Validar cada medida da linha
    state.columns.forEach(col => {
      const value = row.measurements[col.id];
      if (value) {
        const measurementErrors = validateMeasurementValue(value, row.id, col.id);
        errors.push(...measurementErrors);
      }
    });
  });

  // Adicionar erros de duplicatas
  sizeNames.forEach((rowIds, name) => {
    if (rowIds.length > 1) {
      rowIds.forEach(rowId => {
        errors.push({
          rowId,
          field: 'size',
          message: `Nome de tamanho duplicado: "${name}"`,
        });
      });
    }
  });

  // Validar nomes de colunas
  const columnNames = new Map<string, string[]>();
  state.columns.forEach(col => {
    if (!col.name || col.name.trim() === '') {
      errors.push({
        columnId: col.id,
        field: 'name',
        message: 'Nome da medida não pode ser vazio',
      });
    } else {
      const normalizedName = col.name.trim().toLowerCase();
      if (!columnNames.has(normalizedName)) {
        columnNames.set(normalizedName, []);
      }
      columnNames.get(normalizedName)!.push(col.id);

      if (col.name.length > VALIDATION.MEASUREMENT_NAME_MAX_LENGTH) {
        errors.push({
          columnId: col.id,
          field: 'name',
          message: `Nome da medida muito longo (máx. ${VALIDATION.MEASUREMENT_NAME_MAX_LENGTH} caracteres)`,
        });
      }
    }
  });

  // Adicionar erros de duplicatas de colunas
  columnNames.forEach((colIds, name) => {
    if (colIds.length > 1) {
      colIds.forEach(colId => {
        errors.push({
          columnId: colId,
          field: 'name',
          message: `Nome de medida duplicado: "${name}"`,
        });
      });
    }
  });

  return {
    isValid: errors.length === 0,
    errors,
  };
}

// ============================================
// VALIDAÇÃO DE VALORES INDIVIDUAIS
// ============================================

/**
 * Valida um valor de medida individual (min/max)
 */
export function validateMeasurementValue(
  value: MeasurementValue,
  rowId?: string,
  columnId?: string
): ValidationError[] {
  const errors: ValidationError[] = [];

  // Validar min
  if (value.min !== undefined) {
    if (value.min < VALIDATION.MIN_VALUE) {
      errors.push({
        rowId,
        columnId,
        field: 'min',
        message: `Valor mínimo deve ser maior ou igual a ${VALIDATION.MIN_VALUE}`,
      });
    }
    if (value.min > VALIDATION.MAX_VALUE) {
      errors.push({
        rowId,
        columnId,
        field: 'min',
        message: `Valor mínimo deve ser menor ou igual a ${VALIDATION.MAX_VALUE}`,
      });
    }
  }

  // Validar max
  if (value.max !== undefined) {
    if (value.max < VALIDATION.MIN_VALUE) {
      errors.push({
        rowId,
        columnId,
        field: 'max',
        message: `Valor máximo deve ser maior ou igual a ${VALIDATION.MIN_VALUE}`,
      });
    }
    if (value.max > VALIDATION.MAX_VALUE) {
      errors.push({
        rowId,
        columnId,
        field: 'max',
        message: `Valor máximo deve ser menor ou igual a ${VALIDATION.MAX_VALUE}`,
      });
    }
  }

  // Validar min <= max
  if (value.min !== undefined && value.max !== undefined && value.min > value.max) {
    errors.push({
      rowId,
      columnId,
      field: 'min',
      message: 'Valor mínimo deve ser menor ou igual ao máximo',
    });
  }

  return errors;
}

// ============================================
// VALIDAÇÕES ESPECÍFICAS
// ============================================

/**
 * Valida apenas os nomes dos tamanhos (para validação em tempo real)
 */
export function validateSizeNames(state: SizeTableEditorState): ValidationError[] {
  const errors: ValidationError[] = [];
  const sizeNames = new Map<string, string[]>();

  state.rows.forEach(row => {
    if (!row.name || row.name.trim() === '') {
      errors.push({
        rowId: row.id,
        field: 'size',
        message: 'Nome do tamanho não pode ser vazio',
      });
    } else {
      const normalizedName = row.name.trim().toLowerCase();
      if (!sizeNames.has(normalizedName)) {
        sizeNames.set(normalizedName, []);
      }
      sizeNames.get(normalizedName)!.push(row.id);
    }
  });

  // Marcar duplicatas
  sizeNames.forEach((rowIds) => {
    if (rowIds.length > 1) {
      rowIds.forEach(rowId => {
        errors.push({
          rowId,
          field: 'size',
          message: 'Nome de tamanho duplicado',
        });
      });
    }
  });

  return errors;
}

/**
 * Verifica se um valor específico tem erro
 */
export function hasValueError(
  errors: ValidationError[],
  rowId: string,
  columnId: string,
  field?: 'min' | 'max'
): boolean {
  return errors.some(e => 
    e.rowId === rowId && 
    e.columnId === columnId && 
    (!field || e.field === field)
  );
}

/**
 * Obtém a mensagem de erro para um valor específico
 */
export function getValueErrorMessage(
  errors: ValidationError[],
  rowId: string,
  columnId: string,
  field?: 'min' | 'max'
): string | undefined {
  const error = errors.find(e => 
    e.rowId === rowId && 
    e.columnId === columnId && 
    (!field || e.field === field)
  );
  return error?.message;
}

/**
 * Verifica se uma linha tem algum erro
 */
export function hasRowError(errors: ValidationError[], rowId: string): boolean {
  return errors.some(e => e.rowId === rowId);
}

/**
 * Verifica se uma coluna tem algum erro
 */
export function hasColumnError(errors: ValidationError[], columnId: string): boolean {
  return errors.some(e => e.columnId === columnId);
}

/**
 * Filtra erros por linha
 */
export function getRowErrors(errors: ValidationError[], rowId: string): ValidationError[] {
  return errors.filter(e => e.rowId === rowId);
}

/**
 * Filtra erros gerais (sem rowId/columnId)
 */
export function getGeneralErrors(errors: ValidationError[]): ValidationError[] {
  return errors.filter(e => !e.rowId && !e.columnId);
}

// ============================================
// VALIDAÇÃO PARA SALVAMENTO
// ============================================

/**
 * Valida o estado antes de salvar
 * Mais rigorosa que a validação em tempo real
 */
export function validateForSave(state: SizeTableEditorState): ValidationResult {
  const result = validateEditorState(state);

  // Adicionar validações extras para salvamento
  if (state.rows.length === 0) {
    result.errors.push({
      field: 'general',
      message: 'Adicione pelo menos um tamanho antes de salvar',
    });
    result.isValid = false;
  }

  if (state.columns.length === 0) {
    result.errors.push({
      field: 'general',
      message: 'Adicione pelo menos uma medida antes de salvar',
    });
    result.isValid = false;
  }

  return result;
}
