/**
 * Hook que determina se o Meta Pixel pode ser carregado e eventos disparados.
 * Alinhado à LGPD: mesmo critério do analytics interno (logado = implícito; não logado = consent).
 */
import { useAuth } from '@contexts/AuthContext';
import { useAnalyticsConsent } from './use-analytics-consent';

export function useCanTrackMetaPixel(): boolean {
  const { user } = useAuth();
  const { consent } = useAnalyticsConsent();

  // Logado = consentimento implícito; não logado = só se aceitou no banner
  return !!user || consent === true;
}
