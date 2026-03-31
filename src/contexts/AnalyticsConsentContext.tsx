/**
 * Contexto de consentimento de analytics (LGPD).
 * Estado único compartilhado entre ConsentBanner e Meta Pixel para que,
 * ao aceitar o banner, o pixel passe a carregar na mesma sessão.
 */
import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { supabase } from '@lib/supabase';
import { getAnalyticsEnrichment } from '@utils/collect/init';

const STORAGE_KEY_CONSENT = 'analytics_consent';
const STORAGE_KEY_SESSION = 'analytics_session_id';

const storage = {
  getItem: (key: string) => localStorage.getItem(key),
  setItem: (key: string, value: string) => localStorage.setItem(key, value),
  removeItem: (key: string) => localStorage.removeItem(key),
};

const generateSessionId = () => crypto.randomUUID();

const getIPAddress = async (): Promise<string | null> => {
  try {
    const res = await fetch('https://api.ipify.org?format=json');
    const data = await res.json();
    return data.ip ?? null;
  } catch {
    return null;
  }
};

const generateAnonymousFingerprint = () =>
  'anonymous_' + crypto.randomUUID().replace(/-/g, '').substring(0, 13);

const getCurrentFingerprint = () => ({
  fingerprint: 'web_' + crypto.randomUUID().replace(/-/g, '').substring(0, 13),
});

export interface AnalyticsConsentState {
  consent: boolean | null;
  sessionId: string | null;
  isLoading: boolean;
  error: string | null;
}

export interface AnalyticsConsentActions {
  requestConsent: (choice: 'accept' | 'reject') => Promise<void>;
  trackEvent: (eventData: any) => Promise<any>;
  clearConsent: () => Promise<void>;
  retryPendingEvents: () => Promise<void>;
}

export const generateSessionIdExport = generateSessionId;

type ContextValue = AnalyticsConsentState & AnalyticsConsentActions;

const AnalyticsConsentContext = createContext<ContextValue | null>(null);

export function useAnalyticsConsentContext(): ContextValue {
  const ctx = useContext(AnalyticsConsentContext);
  if (!ctx) {
    throw new Error('useAnalyticsConsent must be used within AnalyticsConsentProvider');
  }
  return ctx;
}

interface AnalyticsConsentProviderProps {
  children: React.ReactNode;
}

export const AnalyticsConsentProvider: React.FC<AnalyticsConsentProviderProps> = ({ children }) => {
  const [consent, setConsent] = useState<boolean | null>(null);
  const [sessionId, setSessionId] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const saved = storage.getItem(STORAGE_KEY_CONSENT);
    const savedSession = storage.getItem(STORAGE_KEY_SESSION);
    if (saved !== null) {
      setConsent(saved === 'true');
      setSessionId(savedSession);
    }
  }, []);

  const requestConsent = useCallback(async (choice: 'accept' | 'reject') => {
    setIsLoading(true);
    setError(null);
    try {
      if (choice === 'accept') {
        const newSessionId = generateSessionId();
        setConsent(true);
        setSessionId(newSessionId);
        storage.setItem(STORAGE_KEY_CONSENT, 'true');
        storage.setItem(STORAGE_KEY_SESSION, newSessionId);
      } else {
        setConsent(false);
        setSessionId(null);
        storage.setItem(STORAGE_KEY_CONSENT, 'false');
        storage.removeItem(STORAGE_KEY_SESSION);
      }
    } catch (err) {
      console.error('Erro ao salvar consentimento:', err);
      setError('Erro ao salvar configurações de privacidade');
    } finally {
      setIsLoading(false);
    }
  }, []);

  const trackEvent = useCallback(
    async (eventData: any) => {
      if (consent === null) {
        try {
          const enrichment = getAnalyticsEnrichment();
          const anonymousEventData = {
            seller_id: eventData.seller_id,
            event_type: eventData.event_type,
            product_id: eventData.product_id,
            event_data: {
              platform: eventData.event_data?.platform ?? null,
              app_version: eventData.event_data?.app_version ?? null,
              device_type: enrichment.device_type,
              referrer: enrichment.referrer,
            },
            session_id: null,
            user_agent: null,
            ip_address: null,
            consent_given: false,
            consent_timestamp: null,
            device_fingerprint: generateAnonymousFingerprint(),
          };
          const result = await supabase.from('analytics_events').insert(anonymousEventData);
          if (result.error && result.error.code !== 'PGRST301' && !String(result.error.message).includes('401')) {
            if (import.meta.env.DEV) console.warn('⚠️ Erro ao inserir evento anônimo:', result.error);
          }
          return result;
        } catch (e: any) {
          if (e?.code === 'PGRST301' || e?.status === 401) return null;
          if (import.meta.env.DEV) console.error('Erro ao rastrear evento anônimo:', e);
          return null;
        }
      }

      try {
        const { data: { user } } = await supabase.auth.getUser();
        if (user) {
          if (import.meta.env.DEV) console.warn('useAnalyticsConsent não deve ser usado para usuários logados. Use useAnalytics.');
          return null;
        }

        if (consent === true) {
          const ipAddress = await getIPAddress();
          const userAgent = typeof navigator !== 'undefined' ? navigator.userAgent : 'React Native App';
          const deviceFingerprint = getCurrentFingerprint();
          const enrichment = getAnalyticsEnrichment();
          const result = await supabase.from('analytics_events').insert({
            ...eventData,
            event_data: {
              ...eventData.event_data,
              ...enrichment,
            },
            session_id: sessionId,
            user_agent: userAgent,
            ip_address: ipAddress,
            consent_given: true,
            consent_timestamp: new Date().toISOString(),
            device_fingerprint: deviceFingerprint.fingerprint,
          });
          if (result.error && result.error.code !== 'PGRST301' && !String(result.error.message).includes('401')) {
            if (import.meta.env.DEV) console.warn('⚠️ Erro ao inserir evento de analytics:', result.error);
          }
          return result;
        }

        const rejectEnrichment = getAnalyticsEnrichment();
        const anonymousEventData = {
          seller_id: eventData.seller_id,
          event_type: eventData.event_type,
          product_id: eventData.product_id,
          event_data: {
            platform: eventData.event_data?.platform ?? null,
            app_version: eventData.event_data?.app_version ?? null,
            device_type: rejectEnrichment.device_type,
            referrer: rejectEnrichment.referrer,
          },
          session_id: null,
          user_agent: null,
          ip_address: null,
          consent_given: false,
          consent_timestamp: null,
          device_fingerprint: generateAnonymousFingerprint(),
        };
        const result = await supabase.from('analytics_events').insert(anonymousEventData);
        if (result.error && result.error.code !== 'PGRST301' && !String(result.error.message).includes('401')) {
          if (import.meta.env.DEV) console.warn('⚠️ Erro ao inserir evento anônimo:', result.error);
        }
        return result;
      } catch (err: any) {
        if (err?.code === 'PGRST301' || err?.status === 401) return null;
        if (import.meta.env.DEV) console.error('Erro ao rastrear evento:', err);
        setError('Erro ao enviar dados de analytics');
        return null;
      }
    },
    [consent, sessionId]
  );

  const clearConsent = useCallback(async () => {
    try {
      setConsent(null);
      setSessionId(null);
      storage.removeItem(STORAGE_KEY_CONSENT);
      storage.removeItem(STORAGE_KEY_SESSION);
    } catch (err) {
      console.error('Erro ao limpar consentimento:', err);
      setError('Erro ao limpar configurações de privacidade');
    }
  }, []);

  const retryPendingEvents = useCallback(async () => {
    if (import.meta.env.DEV) console.log('Retry de eventos pendentes será implementado na Fase 8.2.1');
  }, []);

  const value: ContextValue = {
    consent,
    sessionId,
    isLoading,
    error,
    requestConsent,
    trackEvent,
    clearConsent,
    retryPendingEvents,
  };

  return (
    <AnalyticsConsentContext.Provider value={value}>
      {children}
    </AnalyticsConsentContext.Provider>
  );
};
