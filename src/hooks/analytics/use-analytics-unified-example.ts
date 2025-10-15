// apps/mobile/hooks/use-analytics-unified-example.ts
// Exemplo de uso do useAnalyticsUnified
// Este arquivo demonstra como usar o hook unificado nos componentes

import { useAnalyticsUnified } from './use-analytics-unified';

// Exemplo 1: Componente que funciona para usuários logados e não logados
export const ExampleProductCard = ({ product, sellerId }: { product: any, sellerId: string }) => {
  const { 
    trackProductView, 
    trackCartAdd,
    consent, 
    requestConsent,
    isLoading 
  } = useAnalyticsUnified();

  const handleProductPress = () => {
    // Funciona automaticamente para usuários logados e não logados
    trackProductView(product.id, sellerId);
  };

  const handleAddToCart = () => {
    // Funciona automaticamente para usuários logados e não logados
    trackCartAdd(product.id, sellerId, 1);
  };

  const handleConsentAccept = () => {
    // Apenas para usuários não logados
    if (requestConsent) {
      requestConsent('accept');
    }
  };

  const handleConsentReject = () => {
    // Apenas para usuários não logados
    if (requestConsent) {
      requestConsent('reject');
    }
  };

  return {
    // Render do componente...
    handleProductPress,
    handleAddToCart,
    handleConsentAccept,
    handleConsentReject,
    showConsentBanner: consent === null, // Mostrar banner se não decidiu
    isProcessing: isLoading
  };
};

// Exemplo 2: Migração gradual de useAnalytics para useAnalyticsUnified
export const ExampleMigration = () => {
  // ANTES (useAnalytics):
  // const { trackProductView, trackStoreView } = useAnalytics();
  
  // DEPOIS (useAnalyticsUnified):
  const { trackProductView, trackStoreView } = useAnalyticsUnified();
  
  // O código funciona EXATAMENTE igual!
  // A única diferença é que agora funciona para usuários não logados também
  
  const handleProductView = (productId: string, sellerId: string) => {
    trackProductView(productId, sellerId);
  };

  const handleStoreView = (sellerId: string) => {
    trackStoreView(sellerId);
  };

  return {
    handleProductView,
    handleStoreView
  };
};

// Exemplo 3: Uso avançado com detecção de estado
export const ExampleAdvancedUsage = () => {
  const analytics = useAnalyticsUnified();
  
  // Detectar se é usuário logado ou não
  const isLoggedIn = analytics.consent === true && analytics.sessionId && !analytics.requestConsent;
  const isAnonymous = analytics.consent === false;
  const needsConsent = analytics.consent === null;
  
  const handleTracking = (eventData: any) => {
    if (isLoggedIn) {
      console.log('Usuário logado - dados precisos');
    } else if (isAnonymous) {
      console.log('Usuário anônimo - dados anônimos');
    } else if (needsConsent) {
      console.log('Usuário precisa decidir sobre consentimento');
      return; // Não rastrear até decidir
    }
    
    analytics.trackEvent(eventData);
  };

  return {
    isLoggedIn,
    isAnonymous,
    needsConsent,
    handleTracking,
    analytics
  };
};
