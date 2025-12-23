// Componente para monitorar e exibir status de conexão
import React, { useEffect, useState } from 'react';
import { useConnectionMonitor } from '@hooks/common/useConnectionMonitor';
import './ConnectionMonitor.css';

export const ConnectionMonitor: React.FC = () => {
  const { isOnline, wasOffline, isSlowConnection } = useConnectionMonitor();
  const [showWarning, setShowWarning] = useState(false);
  const [showOffline, setShowOffline] = useState(false);

  useEffect(() => {
    if (!isOnline) {
      setShowOffline(true);
      setShowWarning(false);
    } else if (wasOffline) {
      // Mostrar mensagem de reconexão brevemente
      setShowOffline(false);
      setShowWarning(true);
      const timer = setTimeout(() => setShowWarning(false), 3000);
      return () => clearTimeout(timer);
    } else if (isSlowConnection) {
      setShowWarning(true);
    } else {
      setShowWarning(false);
      setShowOffline(false);
    }
  }, [isOnline, wasOffline, isSlowConnection]);

  if (showOffline) {
    return (
      <div className="connection-monitor offline">
        <div className="connection-monitor-content">
          <span className="connection-icon">⚠️</span>
          <span className="connection-message">
            Você está offline. Verifique sua conexão com a internet.
          </span>
        </div>
      </div>
    );
  }

  if (showWarning) {
    return (
      <div className="connection-monitor warning">
        <div className="connection-monitor-content">
          <span className="connection-icon">⚡</span>
          <span className="connection-message">
            {wasOffline 
              ? 'Conexão restaurada!' 
              : 'Conexão lenta detectada. Algumas operações podem demorar mais.'}
          </span>
        </div>
      </div>
    );
  }

  return null;
};



