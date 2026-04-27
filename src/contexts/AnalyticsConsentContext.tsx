/**
 * Contexto de consentimento de analytics (LGPD).
 * Estado único compartilhado entre ConsentBanner e Meta Pixel para que,
 * ao aceitar o banner, o pixel passe a carregar na mesma sessão.
 */
import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { supabase } from '@lib/supabase';
import { getAnalyticsEnrichment } from '@utils/collect/init';
import { enqueueEvent, disableQueue, enableQueue } from '@utils/collect/event-queue';
import type { CollectedEvent, CollectedEventType } from '@utils/collect/types';

const STORAGE_KEY_CONSENT = 'analytics_consent';
const STORAGE_KEY_SESSION = 'analytics_session_id';

const storage = {
  getItem: (key: string) => localStorage.getItem(key),
  setItem: (key: string, value: string) => localStorage.setItem(key, value),
  removeItem: (key: string) => localStorage.removeItem(key),
};

const generateSessionId = () => crypto.randomUUID();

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
        enableQueue();
      } else {
        setConsent(false);
        setSessionId(null);
        storage.setItem(STORAGE_KEY_CONSENT, 'false');
        storage.removeItem(STORAGE_KEY_SESSION);
        disableQueue();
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
          const enrichment = getAnalyticsEnrichment() as Record<string, unknown>;
          const collected: CollectedEvent = {
            event_type: eventData.event_type as CollectedEventType,
            session_id: enrichment.session_id as string,
            visitor_id: enrichment.visitor_id as string,
            user_id: null,
            referrer: enrichment.referrer as string | undefined,
            utm_source: enrichment.utm_source as string | undefined,
            utm_medium: enrichment.utm_medium as string | undefined,
            utm_campaign: enrichment.utm_campaign as string | undefined,
            utm_term: enrichment.utm_term as string | undefined,
            utm_content: enrichment.utm_content as string | undefined,
            gclid: enrichment.gclid as string | undefined,
            fbclid: enrichment.fbclid as string | undefined,
            page_url: typeof window !== 'undefined' ? window.location.href : undefined,
            page_path: typeof window !== 'undefined' ? window.location.pathname : undefined,
            page_title: typeof document !== 'undefined' ? document.title : undefined,
            product_id: eventData.product_id,
            seller_id: eventData.seller_id,
            occurred_at: new Date().toISOString(),
            event_data: eventData.event_data,
          };
          enqueueEvent(collected);
          return null;
        } catch (e: any) {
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
          const enrichment = getAnalyticsEnrichment() as Record<string, unknown>;
          const collected: CollectedEvent = {
            event_type: eventData.event_type as CollectedEventType,
            session_id: (enrichment.session_id as string) || sessionId || '',
            visitor_id: enrichment.visitor_id as string,
            user_id: null,
            referrer: enrichment.referrer as string | undefined,
            utm_source: enrichment.utm_source as string | undefined,
            utm_medium: enrichment.utm_medium as string | undefined,
            utm_campaign: enrichment.utm_campaign as string | undefined,
            utm_term: enrichment.utm_term as string | undefined,
            utm_content: enrichment.utm_content as string | undefined,
            gclid: enrichment.gclid as string | undefined,
            fbclid: enrichment.fbclid as string | undefined,
            page_url: typeof window !== 'undefined' ? window.location.href : undefined,
            page_path: typeof window !== 'undefined' ? window.location.pathname : undefined,
            page_title: typeof document !== 'undefined' ? document.title : undefined,
            product_id: eventData.product_id,
            seller_id: eventData.seller_id,
            occurred_at: new Date().toISOString(),
            event_data: eventData.event_data,
          };
          enqueueEvent(collected);
          return null;
        }

        // consent === false: queue is disabled, event is silently dropped.
        return null;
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
