// hooks/size-tables/index.ts
// Hooks para sistema de tabelas de tamanho por categoria

export { useCategorySizeTables } from './useCategorySizeTables';
export { useSubcategorySizeTables } from './useSubcategorySizeTables';
export { useSizeTableTemplates } from './useSizeTableTemplates';
export { useProductSizeCharts } from './useProductSizeCharts';

// Re-exportar tipos da lib
export type {
  SizeTable,
  SizeData,
  CategorySizeTable,
  SubcategorySizeTable,
  SizeTableTemplate
} from '../../lib/size-tables';
