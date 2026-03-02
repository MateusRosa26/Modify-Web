/**
 * Utilitário para disparar eventos do Meta Pixel de forma segura.
 * Sempre verifica canTrack e existência de window.fbq para evitar erros e garantir LGPD.
 */

const META_PIXEL_ID = import.meta.env.VITE_META_PIXEL_ID as string | undefined;

export function getMetaPixelId(): string | undefined {
  if (typeof window === 'undefined') return undefined;
  const id = META_PIXEL_ID?.trim();
  return id || undefined;
}

export function isMetaPixelAvailable(): boolean {
  return typeof window !== 'undefined' && typeof window.fbq === 'function';
}

/**
 * Dispara um evento do Pixel apenas se canTrack e fbq estiverem disponíveis.
 * Não lança erro; falha silenciosamente quando não permitido.
 */
export function trackMetaPixelEvent(
  canTrack: boolean,
  eventName: string,
  params?: Record<string, unknown>
): void {
  if (!canTrack || !isMetaPixelAvailable()) return;
  try {
    window.fbq!('track', eventName, params);
  } catch {
    // Falha silenciosa para não quebrar o fluxo
  }
}
