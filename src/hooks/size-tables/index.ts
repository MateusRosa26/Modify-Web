// hooks/size-tables/index.ts
// Hooks para sistema de tabelas de tamanho por categoria

// Hooks existentes
export { useCategorySizeTables } from './useCategorySizeTables';
export { useSubcategorySizeTables } from './useSubcategorySizeTables';
export { useSizeTableTemplates } from './useSizeTableTemplates';
export { useProductSizeCharts } from './useProductSizeCharts';

// Novos hooks para o editor
export { useSizeTableEditor } from './useSizeTableEditor';
export type { UseSizeTableEditorOptions, UseSizeTableEditorReturn } from './useSizeTableEditor';

export { useSizeTableDefaults } from './useSizeTableDefaults';
export type { UseSizeTableDefaultsOptions, UseSizeTableDefaultsReturn } from './useSizeTableDefaults';

export { useSizeTableValidation } from './useSizeTableValidation';
export type { UseSizeTableValidationOptions, UseSizeTableValidationReturn } from './useSizeTableValidation';

// Re-exportar tipos da lib
export type {
  SizeTable,
  SizeData,
  CategorySizeTable,
  SubcategorySizeTable,
  SizeTableTemplate
} from '../../lib/size-tables';
