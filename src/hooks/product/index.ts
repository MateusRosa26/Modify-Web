// BARREL EXPORT - PONTO DE ENTRADA ÚNICO PARA HOOKS DE PRODUTOS
// Este arquivo centraliza todas as exportações de hooks de produtos
// Seguindo a metodologia: CONGELAR → ALIAS → REFATORAR → SUBSTITUIR

// PASSO 2 - Hook base unificado
export { 
  useProductsBase, 
  type ProductBase, 
  type ProductsOptions, 
  type ProductsResult,
  clearProductsCache,
  getCacheStats
} from './base';

// PASSO 3 - Wrappers refatorados (usando useProductsBase internamente)
// Exportar com nomes originais para manter compatibilidade
export { 
  useAllProducts, 
  type AllProduct 
} from './all-products';
export { 
  useTrendingProducts, 
  type TrendingProduct 
} from './trending-products';
export { 
  useNewProducts, 
  type NewProduct 
} from './new-products';
export { 
  useRecommendedProducts, 
  type RecommendedProduct 
} from './recommended-products';
export { 
  useSellerProducts, 
  type SellerProduct,
  type CreateProductData
} from './seller-products';
export { 
  usePublicSellerProducts, 
  type PublicSellerProduct 
} from './public-seller-products';

// PASSO 4 - Funcionalidades de criação e qualidade
export { useProductCreation } from './product-creation';
export { 
  useProductQuality, 
  type ProductQuality, 
  type QualityLevel, 
  type Fabric 
} from './product-quality';
export { useProductDetails } from './use-product-details';
export { 
  useProductReviews,
  type ProductReview,
  type ReviewSummary,
  type ProductReviewsData
} from './use-product-reviews';
export { 
  useStickyCTA,
  type UseStickyCTAResult
} from './use-sticky-cta';
export { 
  useProductStock,
  type StockStatus,
  type StockInfo
} from './use-product-stock';