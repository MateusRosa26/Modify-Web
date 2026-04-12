// Hook para monitorar conexão e detectar problemas de rede
import { useEffect, useState } from 'react';

export interface ConnectionStatus {
  isOnline: boolean;
  wasOffline: boolean;
  isSlowConnection: boolean;
}

export function useConnectionMonitor() {
  const [status, setStatus] = useState<ConnectionStatus>({
    isOnline: navigator.onLine,
    wasOffline: false,
    isSlowConnection: false,
  });

  useEffect(() => {
    // Verificar conexão inicial
    const checkConnection = () => {
      const isOnline = navigator.onLine;
      const wasOffline = !isOnline;
      
      // Verificar se é conexão lenta
      let isSlowConnection = false;
      if ('connection' in navigator) {
        const connection = (navigator as any).connection;
        const effectiveType = connection?.effectiveType;
        isSlowConnection = effectiveType === 'slow-2g' || effectiveType === '2g';
      }

      setStatus({
        isOnline,
        wasOffline,
        isSlowConnection,
      });
    };

    // Verificar periodicamente
    const interval = setInterval(checkConnection, 5000);

    // Escutar eventos de conexão
    window.addEventListener('online', checkConnection);
    window.addEventListener('offline', checkConnection);

    // Escutar mudanças na conexão
    if ('connection' in navigator) {
      const connection = (navigator as any).connection;
      connection?.addEventListener('change', checkConnection);
    }

    checkConnection();

    return () => {
      clearInterval(interval);
      window.removeEventListener('online', checkConnection);
      window.removeEventListener('offline', checkConnection);
      if ('connection' in navigator) {
        const connection = (navigator as any).connection;
        connection?.removeEventListener('change', checkConnection);
      }
    };
  }, []);

  return status;
}



