// src/utils/analytics/connectivity-utils.ts
// Fase 8.2.2: Utilitários de Conectividade
// Sistema de detecção de conectividade e retry automático

// Web-compatible connectivity detection
const getNetworkInfo = async () => {
  if ('connection' in navigator) {
    const connection = (navigator as any).connection;
    return {
      isConnected: navigator.onLine,
      isInternetReachable: navigator.onLine,
      type: connection?.effectiveType || 'unknown',
      downlink: connection?.downlink || 0,
      rtt: connection?.rtt || 0
    };
  }
  
  return {
    isConnected: navigator.onLine,
    isInternetReachable: navigator.onLine,
    type: 'unknown',
    downlink: 0,
    rtt: 0
  };
};

// Interface para estado de conectividade
export interface ConnectivityState {
  isConnected: boolean;
  isInternetReachable: boolean;
  type: string | null;
  isConnectedFast: boolean;
  isConnectedSlow: boolean;
}

// Configurações de conectividade
export const CONNECTIVITY_CONFIG = {
  CHECK_INTERVAL: 5000, // 5 segundos
  FAST_CONNECTION_TYPES: ['wifi', 'ethernet'],
  SLOW_CONNECTION_TYPES: ['cellular', 'bluetooth', 'wimax'],
  RETRY_ON_CONNECT: true,
  RETRY_DELAY: 2000 // 2 segundos após conectar
};

// Verificar se conexão é rápida
export const isFastConnection = (type: string | null): boolean => {
  return type ? CONNECTIVITY_CONFIG.FAST_CONNECTION_TYPES.includes(type) : false;
};

// Verificar se conexão é lenta
export const isSlowConnection = (type: string | null): boolean => {
  return type ? CONNECTIVITY_CONFIG.SLOW_CONNECTION_TYPES.includes(type) : false;
};

// Obter estado de conectividade atual
export const getCurrentConnectivity = async (): Promise<ConnectivityState> => {
  try {
    const state = await getNetworkInfo();
    
    return {
      isConnected: state.isConnected,
      isInternetReachable: state.isInternetReachable,
      type: state.type,
      isConnectedFast: isFastConnection(state.type),
      isConnectedSlow: isSlowConnection(state.type)
    };
  } catch (error) {
    console.error('Erro ao obter estado de conectividade:', error);
    return {
      isConnected: false,
      isInternetReachable: false,
      type: null,
      isConnectedFast: false,
      isConnectedSlow: false
    };
  }
};

// Verificar se deve tentar retry baseado na conectividade
export const shouldRetryBasedOnConnectivity = (connectivity: ConnectivityState): boolean => {
  // Só tentar retry se estiver conectado e com internet
  return connectivity.isConnected && connectivity.isInternetReachable;
};

// Calcular delay de retry baseado na conectividade
export const calculateRetryDelayBasedOnConnectivity = (connectivity: ConnectivityState): number => {
  if (connectivity.isConnectedFast) {
    return 1000; // 1 segundo para conexão rápida
  } else if (connectivity.isConnectedSlow) {
    return 5000; // 5 segundos para conexão lenta
  } else {
    return 10000; // 10 segundos para conexão desconhecida
  }
};

// Verificar se conexão é estável (conectado há mais de 30 segundos)
export const isConnectionStable = (lastConnectedTime: string | null): boolean => {
  if (!lastConnectedTime) return false;
  
  const now = new Date();
  const lastConnected = new Date(lastConnectedTime);
  const timeDiff = now.getTime() - lastConnected.getTime();
  
  return timeDiff > 30000; // 30 segundos
};

// Verificar se deve pausar retry baseado na conectividade
export const shouldPauseRetry = (connectivity: ConnectivityState): boolean => {
  // Pausar se não estiver conectado ou sem internet
  return !connectivity.isConnected || !connectivity.isInternetReachable;
};

// Verificar se deve acelerar retry baseado na conectividade
export const shouldAccelerateRetry = (connectivity: ConnectivityState): boolean => {
  // Acelerar se estiver com conexão rápida e estável
  return connectivity.isConnectedFast && connectivity.isInternetReachable;
};
