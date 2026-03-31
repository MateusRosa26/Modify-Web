// Centralized benchmarks calibrated for Brazilian fashion e-commerce
// Format: { poor, average, good } — thresholds in percentage

export interface BenchmarkThreshold {
  poor: number;
  average: number;
  good: number;
}

export const FASHION_BR_BENCHMARKS: Record<string, BenchmarkThreshold> = {
  store_to_product:   { poor: 25, average: 45, good: 60 },
  product_to_cart:    { poor: 4, average: 8, good: 14 },
  cart_to_checkout:   { poor: 25, average: 45, good: 60 },
  checkout_to_sale:   { poor: 35, average: 50, good: 65 },
  total_conversion:   { poor: 0.8, average: 1.5, good: 3.0 },
  cart_abandonment:   { good: 65, average: 78, poor: 85 },
  repeat_purchase:    { poor: 12, average: 22, good: 35 },
  avg_ticket_br:      { poor: 120, average: 230, good: 350 },
  wishlist_rate:      { poor: 1.5, average: 4, good: 8 },
};
