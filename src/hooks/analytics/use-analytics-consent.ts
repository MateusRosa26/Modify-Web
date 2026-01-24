// apps/mobile/hooks/use-analytics-consent.ts
// Fase 8.1.2: Hook de Consentimento Híbrido
// Sistema híbrido de consentimento para conformidade legal + precisão de dados
// 
// ⚠️ IMPORTANTE: Este hook é APENAS para usuários NÃO LOGADOS
// Para usuários logados, use o hook useAnalytics existente
// 
// USO CORRETO:
// - Usuários logados: useAnalytics() - dados precisos com autenticação
// - Usuários não logados: useAnalyticsConsent() - dados com consentimento

import { useState, useEffect } from 'react';
// Web alternative to AsyncStorage
const AsyncStorage = {
  getItem: (key: string) => localStorage.getItem(key),
  setItem: (key: string, value: string) => localStorage.setItem(key, value),
  removeItem: (key: string) => localStorage.removeItem(key)
};
import { supabase } from '../../lib/supabase';
// Web-compatible device fingerprint functions
const generateAnonymousFingerprint = async () => {
  return 'anonymous_' + Math.random().toString(36).substring(2, 15);
};

const getCurrentFingerprint = async () => {
  return {
    fingerprint: 'web_' + Math.random().toString(36).substring(2, 15)
  };
};

// Funções auxiliares necessárias
export const generateSessionId = () => {
  // Gerar UUID v4 válido
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, function(c) {
    const r = Math.random() * 16 | 0;
    const v = c == 'x' ? r : (r & 0x3 | 0x8);
    return v.toString(16);
  });
};

const getIPAddress = async () => {
  try {
    const response = await fetch('https://api.ipify.org?format=json');
    const data = await response.json();
    return data.ip;
  } catch (error) {
    return null; // Fallback para null se não conseguir obter IP
  }
};

export interface AnalyticsConsentState {
  consent: boolean | null; // null = não decidiu, true = aceitou, false = recusou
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

export const useAnalyticsConsent = (): AnalyticsConsentState & AnalyticsConsentActions => {
  const [consent, setConsent] = useState<boolean | null>(null);
  const [sessionId, setSessionId] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Carregar estado salvo do AsyncStorage na inicialização
  useEffect(() => {
    const loadConsentState = async () => {
      try {
        const savedConsent = await AsyncStorage.getItem('analytics_consent');
        const savedSessionId = await AsyncStorage.getItem('analytics_session_id');
        
        // Só carregar se o usuário já decidiu (não mostrar banner novamente)
        if (savedConsent !== null) {
          setConsent(savedConsent === 'true');
          setSessionId(savedSessionId);
        }
        // Se savedConsent é null, manter consent como null para mostrar banner
      } catch (error) {
        console.error('Erro ao carregar estado de consentimento:', error);
        setError('Erro ao carregar configurações de privacidade');
      }
    };

    loadConsentState();
  }, []);

  const requestConsent = async (choice: 'accept' | 'reject') => {
    setIsLoading(true);
    setError(null);

    try {
      if (choice === 'accept') {
        setConsent(true);
        const newSessionId = generateSessionId();
        setSessionId(newSessionId);
        await AsyncStorage.setItem('analytics_consent', 'true');
        await AsyncStorage.setItem('analytics_session_id', newSessionId);
      } else {
        setConsent(false);
        await AsyncStorage.setItem('analytics_consent', 'false');
        await AsyncStorage.removeItem('analytics_session_id');
      }
    } catch (error) {
      console.error('Erro ao salvar consentimento:', error);
      setError('Erro ao salvar configurações de privacidade');
    } finally {
      setIsLoading(false);
    }
  };

  const trackEvent = async (eventData: any) => {
    if (consent === null) {
      // Usuário ainda não decidiu - coletar dados 100% anônimos (conformidade LGPD)
      console.log("📊 [ANALYTICS] Usuário não decidiu - coletando dados 100% anônimos");
      
      try {
        // Gerar fingerprint anônimo (sem dados pessoais)
        const anonymousFingerprint = await generateAnonymousFingerprint();
        
        // Coleta 100% anônima para conformidade legal
        const anonymousEventData = {
          seller_id: eventData.seller_id, // ID do vendedor (não é pessoal)
          event_type: eventData.event_type, // Tipo de evento (não é pessoal)
          product_id: eventData.product_id, // ID do produto (não é pessoal)
          // REMOVER dados pessoais do event_data
          event_data: {
            platform: eventData.event_data?.platform || null, // android/ios (não é pessoal)
            app_version: eventData.event_data?.app_version || null, // versão do app (não é pessoal)
            // REMOVER: user_id, user_type, timezone, locale, deviceId
            // MANTER apenas dados técnicos não-identificáveis
          },
          session_id: null, // Sem session tracking
          user_agent: null, // Sem user agent
          ip_address: null, // Sem IP
          consent_given: false, // false = dados anônimos
          consent_timestamp: null,
          device_fingerprint: anonymousFingerprint // Fingerprint anônimo
        };
        
        const result = await supabase.from('analytics_events').insert(anonymousEventData);
        
        // Tratar erro 401 silenciosamente (erro esperado quando RLS bloqueia inserção anônima)
        if (result.error) {
          const is401Error = result.error.code === 'PGRST301' || 
                           result.error.message?.includes('401') || 
                           result.error.status === 401 ||
                           result.error.message?.includes('Unauthorized');
          
          if (is401Error) {
            // Erro 401 é esperado quando políticas RLS bloqueiam inserção anônima
            // Não logar como erro, apenas retornar null silenciosamente
            return null;
          }
          
          // Para outros erros, logar normalmente
          if (import.meta.env.DEV) {
            console.warn('⚠️ Erro ao inserir evento anônimo de analytics:', result.error);
          }
        }
        
        return result;
      } catch (error: any) {
        // Tratar erro 401 no catch também
        const is401Error = error?.code === 'PGRST301' || 
                          error?.message?.includes('401') || 
                          error?.status === 401 ||
                          error?.message?.includes('Unauthorized');
        
        if (is401Error) {
          // Erro 401 é esperado - não logar
          return null;
        }
        
      if (import.meta.env.DEV) {
        console.error('Erro ao rastrear evento anônimo:', error);
      }
        return null;
      }
    }

    // Log sempre para debug
    console.log("📊 [ANALYTICS] Tracking event (consent):", {
      type: eventData.event_type,
      product_id: eventData.product_id,
      seller_id: eventData.seller_id,
      consent: consent,
      session_id: sessionId,
      timestamp: new Date().toISOString()
    });

    try {
      // Verificar se usuário está autenticado
      const { data: { user }, error: authError } = await supabase.auth.getUser();
      
      if (user) {
        // Usuário logado - usar sistema de analytics existente
        // Não usar este hook para usuários logados
        console.warn('useAnalyticsConsent não deve ser usado para usuários logados. Use useAnalytics.');
        return null;
      }

      // Usuário não logado - rastrear com consentimento
      if (consent === true) {
        // Dados com consentimento (máxima precisão)
        const ipAddress = await getIPAddress();
        const userAgent = typeof navigator !== 'undefined' ? navigator.userAgent : 'React Native App';
        const deviceFingerprint = await getCurrentFingerprint(); // Fingerprint completo com consentimento
        
        const result = await supabase.from('analytics_events').insert({
          ...eventData,
          session_id: sessionId,
          user_agent: userAgent,
          ip_address: ipAddress,
          consent_given: true,
          consent_timestamp: new Date().toISOString(),
          device_fingerprint: deviceFingerprint.fingerprint // Fingerprint completo
        });
        
        // Tratar erro 401 silenciosamente (erro esperado quando RLS bloqueia inserção anônima)
        if (result.error) {
          const is401Error = result.error.code === 'PGRST301' || 
                           result.error.message?.includes('401') || 
                           result.error.status === 401 ||
                           result.error.message?.includes('Unauthorized');
          
          if (is401Error) {
            // Erro 401 é esperado quando políticas RLS bloqueiam inserção anônima
            // Não logar como erro, apenas retornar null silenciosamente
            return null;
          }
          
          // Para outros erros, logar normalmente
          if (import.meta.env.DEV) {
            console.warn('⚠️ Erro ao inserir evento de analytics:', result.error);
          }
        }
        
        return result;
      } else {
        // Usuário REJEITOU consentimento - dados anônimos completos (fallback legal)
        const anonymousFingerprint = await generateAnonymousFingerprint();
        
        const anonymousEventData = {
          seller_id: eventData.seller_id,
          event_type: eventData.event_type,
          product_id: eventData.product_id,
          event_data: {
            platform: eventData.event_data?.platform || null,
            app_version: eventData.event_data?.app_version || null,
            // REMOVER dados pessoais quando consentimento foi negado
          },
          session_id: null,
          user_agent: null,
          ip_address: null,
          consent_given: false,
          consent_timestamp: null,
          device_fingerprint: anonymousFingerprint
        };
        
        const result = await supabase.from('analytics_events').insert(anonymousEventData);
        
        // Tratar erro 401 silenciosamente (erro esperado quando RLS bloqueia inserção anônima)
        if (result.error) {
          const is401Error = result.error.code === 'PGRST301' || 
                           result.error.message?.includes('401') || 
                           result.error.status === 401 ||
                           result.error.message?.includes('Unauthorized');
          
          if (is401Error) {
            // Erro 401 é esperado quando políticas RLS bloqueiam inserção anônima
            // Não logar como erro, apenas retornar null silenciosamente
            return null;
          }
          
          // Para outros erros, logar normalmente
          if (import.meta.env.DEV) {
            console.warn('⚠️ Erro ao inserir evento anônimo de analytics:', result.error);
          }
        }
        
        return result;
      }
    } catch (error: any) {
      // Tratar erro 401 silenciosamente
      const is401Error = error?.code === 'PGRST301' || 
                        error?.message?.includes('401') || 
                        error?.status === 401 ||
                        error?.message?.includes('Unauthorized');
      
      if (is401Error) {
        // Erro 401 é esperado - não logar
        return null;
      }
      
      if (import.meta.env.DEV) {
        console.error('Erro ao rastrear evento:', error);
      }
      setError('Erro ao enviar dados de analytics');
      return null;
    }
  };

  const clearConsent = async () => {
    try {
      setConsent(null);
      setSessionId(null);
      await AsyncStorage.removeItem('analytics_consent');
      await AsyncStorage.removeItem('analytics_session_id');
      console.log('Consentimento limpo - banner será exibido novamente');
    } catch (error) {
      console.error('Erro ao limpar consentimento:', error);
      setError('Erro ao limpar configurações de privacidade');
    }
  };

  const retryPendingEvents = async () => {
    // Esta função será implementada na Fase 8.2.1
    // Por enquanto, apenas placeholder
    console.log('Retry de eventos pendentes será implementado na Fase 8.2.1');
  };

  return {
    // Estado
    consent,
    sessionId,
    isLoading,
    error,
    
    // Ações
    requestConsent,
    trackEvent,
    clearConsent,
    retryPendingEvents
  };
};
