// =====================================================
// SEÇÃO TAMANHOS - Exportações Principais
// Biblioteca de tabelas de tamanho com defaults
// =====================================================

// Tipos
export type {
  Gender,
  SizeSystem,
  MeasurementValue,
  MeasurementColumn,
  SizeRow,
  SizeTableEditorState,
  ValidationError,
  ValidationResult,
  DefaultSizeTable,
  CategoryDefaults,
  SubcategoryDefaults,
} from './types';

// Constantes
export {
  SIZE_SYSTEMS,
  STANDARD_MEASUREMENTS,
  GENDER_LABELS,
  CATEGORY_NAMES,
  SUBCATEGORY_NAMES,
} from './constants';

// Utilitários
export {
  generateId,
  formatMeasurement,
  parseMeasurementInput,
  createEmptyRow,
  createDefaultColumn,
  createEmptyEditorState,
  cloneEditorState,
} from './utils/helpers';

export {
  validateMeasurementValue,
  validateSizeRow,
  validateEditorState,
} from './utils/validation';

// Dados de Defaults
export {
  getDefaults,
  checkGenderConflict,
  getBestDefaultForMultipleGenders,
  getCategoryDefaults,
  getCategoryDefaultsForGender,
  getSubcategoryDefaults,
  hasSubcategoryDefaults,
} from './defaults';
