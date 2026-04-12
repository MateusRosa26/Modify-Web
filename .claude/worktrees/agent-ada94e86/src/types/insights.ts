// Tipos e interfaces para o sistema de Insights

export type InsightType = 'critical' | 'alert' | 'positive';
export type InsightCategory = 'funnel' | 'catalog' | 'temporal' | 'compound' | 'segmentation' | 'product' | 'coupon' | 'rating';
export type Period = '7d' | '30d' | '60d' | '90d';

export interface Insight {
  id: string;                    // ID único do insight (ex: "low_conversion_total")
  type: InsightType;
  title: string;                 // Título do insight
  description: string;            // Texto da recomendação
  trigger: string;               // Gatilho que disparou o insight (para exibição)
  category: InsightCategory;
  action_url?: string;             // URL para ação direta (ex: página de edição do produto)
  calculated_rate?: number;      // Taxa calculada (opcional, para debug)
  benchmark?: number;            // Benchmark usado (opcional, para debug - NÃO exibir)
  period_comparison?: {          // Comparação temporal (se aplicável)
    current: number;
    previous: number;
    change_percentage: number;
  };
  metadata?: {                   // Dados adicionais específicos do insight
    [key: string]: any;
  };
  created_at: string;            // Data de criação
  expires_at: string;            // Data de expiração (2 semanas após criação)
}

export interface InsightHistoryEntry {
  last_shown: string;          // ISO timestamp
  times_shown: number;          // Quantas vezes foi exibido
  resolved: boolean;            // Se foi resolvido
  resolved_at?: string;         // Quando foi resolvido
}

export interface InsightsHistoryMetadata {
  last_cleanup: string;        // Última limpeza
  version: number;              // Versão do formato (para migrações futuras)
}

export interface InsightsHistory {
  [insightId: string]: InsightHistoryEntry;
}

export interface InsightsHistoryWithMetadata {
  [insightId: string]: InsightHistoryEntry | InsightsHistoryMetadata;
}

export interface FunnelRates {
  store_to_product: number;
  product_to_cart: number;
  cart_to_review: number;
  review_to_sale: number;
  total_conversion: number;
}

export interface Benchmark {
  min: number;
  max: number;
}

export interface CatalogData {
  totalProducts: number;
  productsWithoutQuality: number;
  hasCustomSizeGuide: boolean;
  hasClothingProducts: boolean;
  lowStockHighViews: Array<{
    product_id: string;
    name: string;
    views: number;
    stock: number;
  }>;
  newestProductDate: string | null;
}
