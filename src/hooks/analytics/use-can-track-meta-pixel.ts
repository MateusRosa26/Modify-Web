/**
 * Define se o Meta Pixel pode carregar e disparar eventos (LGPD = mesmo critério do analytics interno).
 */
import { useAuth } from '@contexts/AuthContext';
import { useAnalyticsConsent } from './use-analytics-consent';

export function useCanTrackMetaPixel(): boolean {
  const { user } = useAuth();
  const { consent } = useAnalyticsConsent();
  return !!user || consent === true;
}
