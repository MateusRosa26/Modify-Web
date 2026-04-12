import type { CampaignPreset } from '../../types/campaign';

// Dashboard period type
export type DashboardPeriod = '7d' | '30d' | '60d' | '90d';

// Time series data point
export interface TimeSeriesPoint {
  date: string;
  value: number;
}

// Benchmark level
export type BenchmarkLevel = 'above' | 'average' | 'below';

// Benchmark thresholds (poor = below this is bad, good = above this is great)
export interface BenchmarkThreshold {
  poor: number;
  average: number;
  good: number;
}

// Order statuses that count as successful sales
export const SUCCESS_STATUSES = [
  'PAYMENT_CONFIRMED',
  'IN_PRODUCTION',
  'READY_TO_SHIP',
  'SHIPPED',
  'DELIVERED',
  'COMPLETED',
] as const;

// Benchmarks calibrated for Brazilian fashion e-commerce
export const BENCHMARKS: Record<string, BenchmarkThreshold> = {
  store_to_product:   { poor: 25, average: 45, good: 60 },
  product_to_cart:    { poor: 4, average: 8, good: 14 },
  cart_to_checkout:   { poor: 25, average: 45, good: 60 },
  checkout_to_sale:   { poor: 35, average: 50, good: 65 },
  total_conversion:   { poor: 0.8, average: 1.5, good: 3.0 },
  cart_abandonment:   { good: 65, average: 78, poor: 85 },  // inverted: lower is better
  repeat_purchase:    { poor: 12, average: 22, good: 35 },
  avg_ticket_br:      { poor: 120, average: 230, good: 350 },
  wishlist_rate:      { poor: 1.5, average: 4, good: 8 },
};

// Get benchmark level for a value
export function getBenchmarkLevel(value: number, benchmarkKey: string): BenchmarkLevel {
  const b = BENCHMARKS[benchmarkKey];
  if (!b) return 'average';

  // For cart_abandonment, lower is better (inverted scale)
  if (benchmarkKey === 'cart_abandonment') {
    if (value <= b.good) return 'above';
    if (value >= b.poor) return 'below';
    return 'average';
  }

  if (value >= b.good) return 'above';
  if (value <= b.poor) return 'below';
  return 'average';
}

// Recency x Frequency segment types
export type RecencyLevel = 'recent' | 'distant' | 'very_distant';
export type FrequencyLevel = 'new' | 'recurring' | 'loyal';

export interface SegmentInfo {
  name: string;
  color: string;
  justification: string;
  suggestedAction: string;
}

// Customer segmentation matrix (recency x frequency)
export const SEGMENT_MAP: Record<RecencyLevel, Record<FrequencyLevel, SegmentInfo>> = {
  recent: {
    new: {
      name: 'Novo Ativo',
      color: '#86c7a0',
      justification: 'Comprou pela 1a vez recentemente',
      suggestedAction: 'Enviar cupom de boas-vindas (10%)',
    },
    recurring: {
      name: 'Recorrente',
      color: '#86c7a0',
      justification: 'Comprou 2-3 vezes e continua ativo',
      suggestedAction: 'Enviar cupom de frete grátis',
    },
    loyal: {
      name: 'Fiel',
      color: '#86c7a0',
      justification: 'Compra frequentemente, seus melhores clientes',
      suggestedAction: 'Enviar cupom exclusivo (10%)',
    },
  },
  distant: {
    new: {
      name: 'Sumiu',
      color: '#e2b97e',
      justification: 'Comprou 1 vez há 4-9 meses e não voltou',
      suggestedAction: 'Enviar cupom saudade (10%)',
    },
    recurring: {
      name: 'Esfriando',
      color: '#e2b97e',
      justification: 'Era recorrente, não compra há 4-9 meses',
      suggestedAction: 'Enviar campanha de 15% off',
    },
    loyal: {
      name: 'Em Risco',
      color: '#d4897a',
      justification: 'Era fiel, não compra há 4-9 meses',
      suggestedAction: 'Resgatar com 20% off',
    },
  },
  very_distant: {
    new: {
      name: 'Perdido',
      color: '#e2b97e',
      justification: 'Comprou 1 vez há 9+ meses, difícil reativar',
      suggestedAction: 'Enviar campanha de reencontro (15%)',
    },
    recurring: {
      name: 'Dormente',
      color: '#d4897a',
      justification: 'Era recorrente, sumiu há 9+ meses',
      suggestedAction: 'Enviar surpresa de 20% off',
    },
    loyal: {
      name: 'Precisa Resgatar',
      color: '#d4897a',
      justification: 'Era fiel, sumiu há 9+ meses. Ação urgente.',
      suggestedAction: 'Enviar cupom exclusivo (25%)',
    },
  },
};

// ─── Recency/Frequency Thresholds (calibrated for BR fashion) ───────
export const RECENCY_THRESHOLDS = {
  recent: 120,    // 0-120 days
  distant: 270,   // 121-270 days
  // very_distant: 271+ days (implicit)
} as const;

export const LOYALTY_THRESHOLD = 3; // 3+ orders = loyal (was 4)

/** Classify a customer into a segment key based on days since last purchase and order count */
export function classifyCustomer(daysSinceLastPurchase: number, orderCount: number): { recency: RecencyLevel; frequency: FrequencyLevel; key: string } {
  const recency: RecencyLevel = daysSinceLastPurchase <= RECENCY_THRESHOLDS.recent
    ? 'recent'
    : daysSinceLastPurchase <= RECENCY_THRESHOLDS.distant
      ? 'distant'
      : 'very_distant';
  const frequency: FrequencyLevel = orderCount === 1
    ? 'new'
    : orderCount < LOYALTY_THRESHOLD
      ? 'recurring'
      : 'loyal';
  return { recency, frequency, key: `${recency}_${frequency}` };
}

// ─── Health Groups ──────────────────────────────────────────────────
export type HealthGroup = 'active' | 'attention' | 'risk';

export interface HealthGroupInfo {
  label: string;
  color: string;
  segments: string[];
}

export const HEALTH_GROUPS: Record<HealthGroup, HealthGroupInfo> = {
  active: {
    label: 'Ativos',
    color: '#86c7a0',
    segments: ['recent_new', 'recent_recurring', 'recent_loyal'],
  },
  attention: {
    label: 'Precisam de Atenção',
    color: '#e2b97e',
    segments: ['distant_new', 'distant_recurring', 'very_distant_new'],
  },
  risk: {
    label: 'Em Risco',
    color: '#d4897a',
    segments: ['distant_loyal', 'very_distant_recurring', 'very_distant_loyal'],
  },
};

// Funnel stage colors (warm gradient — 6 stages)
export const FUNNEL_COLORS = [
  '#f0b896', // Viram Produtos (geral)
  '#e6a57e', // Visitas à Loja
  '#d4946b', // Viram Produtos (da loja)
  '#c28358', // Add ao Carrinho
  '#a67245', // Revisaram Pedido
  '#8a6132', // Compraram
] as const;

// Period in days mapping (internal use)
export const PERIOD_DAYS: Record<DashboardPeriod, number> = {
  '7d': 7,
  '30d': 30,
  '60d': 60,
  '90d': 90,
};

// Helper to get date range for a period
export function getDateRange(period: DashboardPeriod): { startDate: Date; endDate: Date; prevStartDate: Date; prevEndDate: Date } {
  const days = PERIOD_DAYS[period];
  const endDate = new Date();
  endDate.setHours(23, 59, 59, 999);

  const startDate = new Date();
  startDate.setDate(startDate.getDate() - days);
  startDate.setHours(0, 0, 0, 0);

  const prevEndDate = new Date(startDate);
  prevEndDate.setMilliseconds(prevEndDate.getMilliseconds() - 1);

  const prevStartDate = new Date(prevEndDate);
  prevStartDate.setDate(prevStartDate.getDate() - days);
  prevStartDate.setHours(0, 0, 0, 0);

  return { startDate, endDate, prevStartDate, prevEndDate };
}

// Shared time-series aggregation helpers
export function groupByDay(items: { created_at: string; value: number }[]): TimeSeriesPoint[] {
  const map: Record<string, number> = {};
  items.forEach((item) => {
    const date = item.created_at.split('T')[0];
    map[date] = (map[date] || 0) + item.value;
  });
  return Object.entries(map)
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([date, value]) => ({ date, value }));
}

export function countByDay(items: { created_at: string }[]): TimeSeriesPoint[] {
  const map: Record<string, number> = {};
  items.forEach((item) => {
    const date = item.created_at.split('T')[0];
    map[date] = (map[date] || 0) + 1;
  });
  return Object.entries(map)
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([date, value]) => ({ date, value }));
}

// ─── Campaign Presets ──────────────────────────────────────────────

/** Presets for campaign creation from customer segments */
export const SEGMENT_CAMPAIGN_PRESETS: Record<string, Omit<CampaignPreset, 'sourceType' | 'sourceKey' | 'targetSegmentKeys'>> = {
  recent_new:             { codePrefixSuggestion: 'PRIMEIRA10', discountType: 'percentage',    discountValue: 10, validityDays: 15 },
  recent_recurring:       { codePrefixSuggestion: 'FRETEOFF',   discountType: 'free_shipping', discountValue: 0,  validityDays: 20 },
  recent_loyal:           { codePrefixSuggestion: 'FIEL',       discountType: 'percentage',    discountValue: 10, validityDays: 30 },
  distant_new:            { codePrefixSuggestion: 'SAUDADE10',  discountType: 'percentage',    discountValue: 10, validityDays: 20 },
  distant_recurring:      { codePrefixSuggestion: 'VOLTE15',    discountType: 'percentage',    discountValue: 15, validityDays: 30 },
  distant_loyal:          { codePrefixSuggestion: 'FALTAVC20',  discountType: 'percentage',    discountValue: 20, validityDays: 30 },
  very_distant_new:       { codePrefixSuggestion: 'REENCONTRO', discountType: 'percentage',    discountValue: 15, validityDays: 30 },
  very_distant_recurring: { codePrefixSuggestion: 'SURPRESA20', discountType: 'percentage',    discountValue: 20, validityDays: 45 },
  very_distant_loyal:     { codePrefixSuggestion: 'EXCLUSIVO25',discountType: 'percentage',    discountValue: 25, validityDays: 45 },
};

/** Presets for campaign creation from insights */
export const INSIGHT_CAMPAIGN_PRESETS: Record<string, Omit<CampaignPreset, 'sourceType' | 'sourceKey'>> = {
  at_risk_growing: {
    codePrefixSuggestion: 'VOLTACLIENTE',
    discountType: 'percentage',
    discountValue: 15,
    validityDays: 30,
    targetSegmentKeys: ['distant_loyal', 'distant_recurring'],
  },
  high_cart_abandonment: {
    codePrefixSuggestion: 'CARRINHO',
    discountType: 'percentage',
    discountValue: 10,
    validityDays: 15,
    targetSegmentKeys: [],
  },
  product_low_conversion: {
    codePrefixSuggestion: 'PROMO',
    discountType: 'percentage',
    discountValue: 10,
    validityDays: 15,
    targetSegmentKeys: [],
  },
};
