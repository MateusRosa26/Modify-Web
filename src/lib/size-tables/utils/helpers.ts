// =====================================================
// FUNÇÕES AUXILIARES PARA TABELAS DE TAMANHO
// =====================================================

import { nanoid } from 'nanoid';
import type { 
  SizeRow, 
  MeasurementColumn, 
  MeasurementValue,
  SizeTableEditorState 
} from '../types';
import { getMeasurementKey } from '../constants';

// ============================================
// GERAÇÃO DE IDs
// ============================================

/**
 * Gera um ID único
 */
export function generateId(): string {
  return nanoid();
}

// ============================================
// CRIAÇÃO DE ELEMENTOS
// ============================================

/**
 * Cria uma nova linha vazia
 */
export function createEmptyRow(existingColumns: MeasurementColumn[]): SizeRow {
  const measurements: Record<string, MeasurementValue> = {};
  existingColumns.forEach(col => {
    measurements[col.id] = {};
  });

  return {
    id: nanoid(),
    name: '',
    measurements,
  };
}

/**
 * Cria uma nova linha com nome
 */
export function createRow(name: string, existingColumns: MeasurementColumn[]): SizeRow {
  const measurements: Record<string, MeasurementValue> = {};
  existingColumns.forEach(col => {
    measurements[col.id] = {};
  });

  return {
    id: nanoid(),
    name,
    measurements,
  };
}

/**
 * Cria uma nova coluna vazia
 */
export function createEmptyColumn(): MeasurementColumn {
  return {
    id: nanoid(),
    name: '',
  };
}

/**
 * Cria uma nova coluna com nome
 */
export function createColumn(name: string): MeasurementColumn {
  return {
    id: nanoid(),
    name,
    key: getMeasurementKey(name),
  };
}

// ============================================
// MANIPULAÇÃO DE ESTADO
// ============================================

/**
 * Adiciona uma coluna a todas as linhas existentes
 */
export function addColumnToRows(rows: SizeRow[], columnId: string): SizeRow[] {
  return rows.map(row => ({
    ...row,
    measurements: {
      ...row.measurements,
      [columnId]: {},
    },
  }));
}

/**
 * Remove uma coluna de todas as linhas
 */
export function removeColumnFromRows(rows: SizeRow[], columnId: string): SizeRow[] {
  return rows.map(row => {
    const { [columnId]: _, ...restMeasurements } = row.measurements;
    return {
      ...row,
      measurements: restMeasurements,
    };
  });
}

/**
 * Reordena linhas (move item de fromIndex para toIndex)
 */
export function reorderRows(rows: SizeRow[], fromIndex: number, toIndex: number): SizeRow[] {
  const result = [...rows];
  const [removed] = result.splice(fromIndex, 1);
  result.splice(toIndex, 0, removed);
  return result;
}

/**
 * Reordena colunas
 */
export function reorderColumns(columns: MeasurementColumn[], fromIndex: number, toIndex: number): MeasurementColumn[] {
  const result = [...columns];
  const [removed] = result.splice(fromIndex, 1);
  result.splice(toIndex, 0, removed);
  return result;
}

// ============================================
// INFORMAÇÕES DO ESTADO
// ============================================

/**
 * Conta o total de células preenchidas
 */
export function countFilledCells(state: SizeTableEditorState): number {
  let count = 0;
  state.rows.forEach(row => {
    Object.values(row.measurements).forEach(value => {
      if (value.min !== undefined || value.max !== undefined) {
        count++;
      }
    });
  });
  return count;
}

/**
 * Verifica se o estado está vazio
 */
export function isStateEmpty(state: SizeTableEditorState): boolean {
  return state.rows.length === 0 && state.columns.length === 0;
}

/**
 * Verifica se o estado tem dados preenchidos
 */
export function hasData(state: SizeTableEditorState): boolean {
  if (state.rows.length === 0) return false;
  
  return state.rows.some(row => {
    if (row.name.trim() !== '') return true;
    return Object.values(row.measurements).some(
      value => value.min !== undefined || value.max !== undefined
    );
  });
}

/**
 * Obtém resumo do estado
 */
export function getStateSummary(state: SizeTableEditorState): {
  totalRows: number;
  totalColumns: number;
  filledCells: number;
  totalCells: number;
  completionPercentage: number;
} {
  const totalRows = state.rows.length;
  const totalColumns = state.columns.length;
  const totalCells = totalRows * totalColumns;
  const filledCells = countFilledCells(state);
  const completionPercentage = totalCells > 0 
    ? Math.round((filledCells / totalCells) * 100) 
    : 0;

  return {
    totalRows,
    totalColumns,
    filledCells,
    totalCells,
    completionPercentage,
  };
}

// ============================================
// FORMATAÇÃO
// ============================================

/**
 * Formata um valor numérico para exibição
 */
export function formatMeasurementValue(value: number | undefined): string {
  if (value === undefined) return '';
  return value.toString();
}

/**
 * Parseia um valor de input para número
 */
export function parseMeasurementInput(input: string): number | undefined {
  if (!input || input.trim() === '') return undefined;
  
  const parsed = parseFloat(input.replace(',', '.'));
  if (isNaN(parsed)) return undefined;
  
  return parsed;
}

/**
 * Formata um range de medida para exibição
 */
export function formatMeasurementRange(value: MeasurementValue): string {
  if (value.min !== undefined && value.max !== undefined) {
    return `${value.min}-${value.max}`;
  }
  if (value.min !== undefined) {
    return `${value.min}+`;
  }
  if (value.max !== undefined) {
    return `até ${value.max}`;
  }
  return '-';
}

// ============================================
// BUSCA E FILTRAGEM
// ============================================

/**
 * Encontra uma linha por ID
 */
export function findRowById(state: SizeTableEditorState, rowId: string): SizeRow | undefined {
  return state.rows.find(row => row.id === rowId);
}

/**
 * Encontra uma coluna por ID
 */
export function findColumnById(state: SizeTableEditorState, columnId: string): MeasurementColumn | undefined {
  return state.columns.find(col => col.id === columnId);
}

/**
 * Encontra o índice de uma linha por ID
 */
export function findRowIndex(state: SizeTableEditorState, rowId: string): number {
  return state.rows.findIndex(row => row.id === rowId);
}

/**
 * Encontra o índice de uma coluna por ID
 */
export function findColumnIndex(state: SizeTableEditorState, columnId: string): number {
  return state.columns.findIndex(col => col.id === columnId);
}
