// =====================================================
// SISTEMA DE TABELAS DE TAMANHO - EDITOR
// =====================================================

// Tipos
export type {
  Gender,
  MeasurementKey,
  MeasurementColumn,
  MeasurementValue,
  SizeRow,
  SizeTableEditorState,
  CategoryDefaultConfig,
  GenderDefaults,
  SubcategoryDefaultConfig,
  ValidationField,
  ValidationError,
  ValidationResult,
  SizeTableEditorProps,
  MeasurementCellProps,
  SizeRowProps,
  TableHeaderProps,
  SizeTableEditorAction,
  SizeData,
} from './types';

// Constantes
export {
  KNOWN_MEASUREMENTS,
  getMeasurementKey,
  getMeasurementDisplayName,
  VALIDATION,
  SIZE_PRESETS,
  MEASUREMENT_PRESETS,
  CATEGORIES_WITH_GENDER_CONFLICT,
  hasGenderConflict,
} from './constants';

// Utilitários
export * from './utils';

// Defaults
export {
  // Funções principais
  getDefaults,
  checkGenderConflict,
  getBestDefaultForMultipleGenders,
  // Categorias
  CATEGORY_DEFAULTS,
  getCategoryDefaults,
  getCategoryDefaultsForGender,
  getAvailableCategories,
  categoryHasGenderDefaults,
  // Subcategorias
  SUBCATEGORY_DEFAULTS,
  getSubcategoryDefaults,
  hasSubcategoryDefaults,
  getSubcategoriesWithDefaults,
  getAllSubcategoryDefaults,
} from './defaults';

export type { GetDefaultsOptions, GetDefaultsResult } from './defaults';
