// =====================================================
// SEÇÃO TAMANHOS - Exportações Principais
// Biblioteca de tabelas de tamanho com defaults
// =====================================================

// Tipos
export type {
  Gender,
  MeasurementValue,
  MeasurementColumn,
  SizeRow,
  SizeTableEditorState,
  ValidationError,
  ValidationResult,
  CategoryDefaultConfig,
  SubcategoryDefaultConfig,
  GenderDefaults,
} from './types';

// Constantes
export {
  KNOWN_MEASUREMENTS,
  SIZE_PRESETS,
  MEASUREMENT_PRESETS,
  VALIDATION,
  CATEGORIES_WITH_GENDER_CONFLICT,
  getMeasurementKey,
  getMeasurementDisplayName,
  hasGenderConflict,
} from './constants';

// Utilitários
export {
  generateId,
  formatMeasurementValue,
  formatMeasurementRange,
  parseMeasurementInput,
  createEmptyRow,
  createEmptyColumn,
  createColumn,
} from './utils/helpers';

// Utilitários de conversão
export {
  createEmptyEditorState,
  cloneEditorState,
} from './utils/converters';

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
