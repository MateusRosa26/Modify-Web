// =====================================================
// SEÇÃO TAMANHOS - Hooks
// =====================================================

// Hooks novos do editor
export { useSizeTableEditor } from './useSizeTableEditor';
export type { UseSizeTableEditorOptions, UseSizeTableEditorReturn } from './useSizeTableEditor';

export { useSizeTableDefaults } from './useSizeTableDefaults';
export type { UseSizeTableDefaultsOptions, UseSizeTableDefaultsReturn } from './useSizeTableDefaults';

export { useSizeTableValidation } from './useSizeTableValidation';
export type { UseSizeTableValidationReturn } from './useSizeTableValidation';

// Hooks existentes (re-exportar para manter compatibilidade)
export { useProductSizeCharts } from './useProductSizeCharts';
export { useProductSizeTables } from './useProductSizeTables';
export { useSellerSizeTables } from './useSellerSizeTables';
export { useSizeTableTemplates } from './useSizeTableTemplates';
export { useSubcategorySizeTables } from './useSubcategorySizeTables';
export { useCategorySizeTables } from './useCategorySizeTables';
