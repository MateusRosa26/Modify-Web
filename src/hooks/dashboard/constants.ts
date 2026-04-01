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
      color: '#16a34a',
      justification: 'Comprou pela primeira vez recentemente. Oportunidade de fidelizar.',
      suggestedAction: 'Enviar email de boas-vindas com desconto na próxima compra',
    },
    recurring: {
      name: 'Recorrente',
      color: '#16a34a',
      justification: 'Comprou 2-3 vezes e continua ativo. Cliente em crescimento.',
      suggestedAction: 'Oferecer frete grátis para incentivar recorrência',
    },
    loyal: {
      name: 'Fiel',
      color: '#16a34a',
      justification: 'Comprou 4+ vezes e está ativo. Seus melhores clientes!',
      suggestedAction: 'Oferecer acesso VIP a lançamentos exclusivos',
    },
  },
  distant: {
    new: {
      name: 'Sumiu',
      color: '#a3a3a3',
      justification: 'Comprou uma vez há 3-6 meses e não voltou.',
      suggestedAction: 'Enviar campanha de reengajamento com 10% de desconto',
    },
    recurring: {
      name: 'Esfriando',
      color: '#b45309',
      justification: 'Era recorrente mas não compra há 3-6 meses.',
      suggestedAction: 'Enviar novidades e promoções personalizadas',
    },
    loyal: {
      name: 'Em Risco',
      color: '#c2410c',
      justification: 'Cliente fiel que não compra há 3-6 meses. Alto valor em risco.',
      suggestedAction: 'Enviar campanha de reengajamento com 15% de desconto',
    },
  },
  very_distant: {
    new: {
      name: 'Perdido',
      color: '#a3a3a3',
      justification: 'Comprou uma vez há mais de 6 meses. Difícil reativar.',
      suggestedAction: 'Incluir em campanhas de reativação genéricas',
    },
    recurring: {
      name: 'Dormente',
      color: '#c2410c',
      justification: 'Era recorrente mas não compra há mais de 6 meses.',
      suggestedAction: 'Enviar oferta agressiva de volta com cupom de 20%',
    },
    loyal: {
      name: 'Precisa Resgatar',
      color: '#c2410c',
      justification: 'Era fiel e sumiu há mais de 6 meses. Precisa de ação urgente.',
      suggestedAction: 'Contato direto com oferta exclusiva e personalizada',
    },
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
const PERIOD_DAYS: Record<DashboardPeriod, number> = {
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
  recent_new:          { codePrefixSuggestion: 'BEMVINDA',    discountType: 'percentage',    discountValue: 10, validityDays: 15 },
  recent_recurring:    { codePrefixSuggestion: 'FRETE',       discountType: 'free_shipping', discountValue: 0,  validityDays: 20 },
  recent_loyal:        { codePrefixSuggestion: 'VIP',         discountType: 'percentage',    discountValue: 10, validityDays: 30 },
  distant_new:         { codePrefixSuggestion: 'VOLTAAQUI',   discountType: 'percentage',    discountValue: 10, validityDays: 20 },
  distant_recurring:   { codePrefixSuggestion: 'SENTIMOS',    discountType: 'percentage',    discountValue: 15, validityDays: 30 },
  distant_loyal:       { codePrefixSuggestion: 'SENTIMOS',    discountType: 'percentage',    discountValue: 15, validityDays: 30 },
  very_distant_new:    { codePrefixSuggestion: 'VOLTA',       discountType: 'percentage',    discountValue: 20, validityDays: 30 },
  very_distant_recurring: { codePrefixSuggestion: 'VOLTA',    discountType: 'percentage',    discountValue: 20, validityDays: 30 },
  very_distant_loyal:  { codePrefixSuggestion: 'VOLTA',       discountType: 'percentage',    discountValue: 20, validityDays: 30 },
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
