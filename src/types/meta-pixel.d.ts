/**
 * Declaração de tipo para o Meta (Facebook) Pixel no ambiente global.
 */
declare global {
  interface Window {
    fbq?: (
      action: 'init' | 'track' | 'trackCustom',
      eventName: string,
      params?: Record<string, unknown>
    ) => void;
  }
}

export {};
