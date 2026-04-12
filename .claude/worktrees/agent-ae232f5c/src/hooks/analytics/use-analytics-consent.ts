/**
 * Hook de consentimento de analytics (LGPD).
 * Usa o estado compartilhado do AnalyticsConsentContext para que
 * ConsentBanner e Meta Pixel (e demais consumidores) vejam o mesmo consent.
 */
export {
  useAnalyticsConsentContext as useAnalyticsConsent,
  type AnalyticsConsentState,
  type AnalyticsConsentActions,
  generateSessionIdExport as generateSessionId,
} from '@contexts/AnalyticsConsentContext';
