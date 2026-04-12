/**
 * Configurações de analytics e correlação de dispositivos
 */

/**
 * Eventos de upsell/recomendação para tracking
 */
export const UPSELL_EVENTS = {
  IMPRESSION: 'upsell_impression',
  CLICK: 'upsell_click',
  ADD_TO_CART: 'upsell_add_to_cart',
  CHECKOUT_EXPAND: 'upsell_checkout_expand',
} as const;

/**
 * Configurações de correlação de dispositivos
 */
export const CORRELATION_CONFIG = {
  MAX_DEVICES_PER_USER: 5, // Máximo 5 dispositivos por usuário
  CORRELATION_WINDOW_HOURS: 24, // Janela de correlação de 24 horas
  MIN_CONFIDENCE: 70, // Confiança mínima para correlação
  BATCH_SIZE: 100, // Tamanho do lote para processamento
  RETRY_ATTEMPTS: 3, // Tentativas de retry
  RETRY_DELAY: 1000, // Delay entre tentativas (ms)
} as const;

