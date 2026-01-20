// =====================================================
// TIPOS PARA O EDITOR DE TABELAS DE TAMANHO
// =====================================================

import type { SizeData } from '../size-tables';

// ============================================
// TIPOS BASE
// ============================================

export type Gender = 'MASCULINO' | 'FEMININO' | 'UNISSEX';

export type MeasurementKey = 
  | 'bust'      // Busto/Torax
  | 'waist'     // Cintura
  | 'hips'      // Quadril
  | 'length'    // Comprimento
  | 'sleeve'    // Manga
  | 'shoulder'  // Ombro a Ombro
  | 'thigh'     // Coxa
  | 'neck'      // Pescoço/Gola
  | 'finger'    // Circunferência do dedo
  | 'foot';     // Comprimento do pé

// ============================================
// ESTRUTURA DO EDITOR (Estado Interno)
// ============================================

export interface MeasurementColumn {
  id: string;                          // nanoid() para identificação
  name: string;                        // Nome display: "Torax", "Cintura"
  key?: MeasurementKey;                // Chave para conversão: "bust", "waist"
}

export interface MeasurementValue {
  min?: number;
  max?: number;
}

export interface SizeRow {
  id: string;                          // nanoid() para identificação
  name: string;                        // Nome do tamanho: "PP", "M", "BR 36"
  measurements: Record<string, MeasurementValue>; // columnId → valores
}

export interface SizeTableEditorState {
  columns: MeasurementColumn[];
  rows: SizeRow[];
}

// ============================================
// DEFAULTS
// ============================================

export interface CategoryDefaultConfig {
  categoryId?: string;
  categoryName: string;
  genders: Partial<Record<Gender, GenderDefaults>>;
}

export interface GenderDefaults {
  sizes: string[];
  measurements: string[];
  values: Record<string, Record<string, MeasurementValue>>; // size → measurement → value
}

export interface SubcategoryDefaultConfig {
  subcategoryId?: string;
  subcategoryName: string;
  parentCategoryName: string;
  gender: Gender;
  sizes: string[];
  measurements: string[];
  values: Record<string, Record<string, MeasurementValue>>;
}

// ============================================
// VALIDAÇÃO
// ============================================

export type ValidationField = 'size' | 'min' | 'max' | 'general' | 'name';

export interface ValidationError {
  rowId?: string;
  columnId?: string;
  field: ValidationField;
  message: string;
}

export interface ValidationResult {
  isValid: boolean;
  errors: ValidationError[];
}

// ============================================
// PROPS DE COMPONENTES
// ============================================

export interface SizeTableEditorProps {
  initialState?: SizeTableEditorState;
  categoryId?: string;
  subcategoryId?: string;
  gender?: Gender;
  onStateChange?: (state: SizeTableEditorState) => void;
  onValidationChange?: (result: ValidationResult) => void;
  disabled?: boolean;
}

export interface MeasurementCellProps {
  value: MeasurementValue;
  onChange: (value: MeasurementValue) => void;
  hasError?: boolean;
  errorMessage?: string;
  disabled?: boolean;
}

export interface SizeRowProps {
  row: SizeRow;
  columns: MeasurementColumn[];
  onNameChange: (name: string) => void;
  onMeasurementChange: (columnId: string, value: MeasurementValue) => void;
  onRemove: () => void;
  errors?: ValidationError[];
  disabled?: boolean;
}

export interface TableHeaderProps {
  columns: MeasurementColumn[];
  onColumnNameChange: (columnId: string, name: string) => void;
  onColumnRemove: (columnId: string) => void;
  onColumnAdd: () => void;
  disabled?: boolean;
}

// ============================================
// ACTIONS DO REDUCER
// ============================================

export type SizeTableEditorAction =
  | { type: 'SET_STATE'; payload: SizeTableEditorState }
  | { type: 'ADD_ROW'; payload?: Partial<SizeRow> }
  | { type: 'REMOVE_ROW'; payload: string }
  | { type: 'UPDATE_ROW_NAME'; payload: { rowId: string; name: string } }
  | { type: 'ADD_COLUMN'; payload?: Partial<MeasurementColumn> }
  | { type: 'REMOVE_COLUMN'; payload: string }
  | { type: 'UPDATE_COLUMN_NAME'; payload: { columnId: string; name: string } }
  | { type: 'UPDATE_MEASUREMENT'; payload: { rowId: string; columnId: string; value: MeasurementValue } }
  | { type: 'CLEAR_ALL' }
  | { type: 'LOAD_DEFAULTS'; payload: SizeTableEditorState };

// ============================================
// RE-EXPORT DO TIPO EXISTENTE
// ============================================

export type { SizeData };
