/**
 * Declaração de tipo para o Meta (Facebook) Pixel no ambiente global.
 * Evita erros de TypeScript ao usar window.fbq.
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
