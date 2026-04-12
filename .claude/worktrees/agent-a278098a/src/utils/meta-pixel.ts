/**
 * Utilitário seguro para o Meta Pixel (guards + LGPD).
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

export function trackMetaPixelEvent(
  canTrack: boolean,
  eventName: string,
  params?: Record<string, unknown>
): void {
  if (!canTrack || !isMetaPixelAvailable()) return;
  try {
    window.fbq!('track', eventName, params);
  } catch {
    // falha silenciosa
  }
}
