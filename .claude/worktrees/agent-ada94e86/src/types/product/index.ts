// =====================================================
// BARREL EXPORT - TIPOS DE PRODUTOS
// =====================================================

export * from './product.types';
export * from './product-wizard.types';
// Export quality-system types explicitly to avoid conflicts
export type {
  QualityLevel,
  Fabric,
  QualityParameter,
  GrammageRule,
  ProductQualitySelection,
  QualityCalculation,
  QualitySystemData
} from './quality-system.types';

