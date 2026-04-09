// Componente para monitorar e exibir status de conexão
import React, { useEffect, useState } from 'react';
import { useConnectionMonitor } from '@hooks/common/useConnectionMonitor';
import { FiAlertTriangle, FiZap } from 'react-icons/fi';
import s from './ConnectionMonitor.module.css';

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
      <div className={`${s['connection-monitor']} ${s.offline}`}>
        <div className={s['connection-monitor-content']}>
          <span className={s['connection-icon']}><FiAlertTriangle /></span>
          <span className={s['connection-message']}>
            Você está offline. Verifique sua conexão com a internet.
          </span>
        </div>
      </div>
    );
  }

  if (showWarning) {
    return (
      <div className={`${s['connection-monitor']} ${s.warning}`}>
        <div className={s['connection-monitor-content']}>
          <span className={s['connection-icon']}><FiZap /></span>
          <span className={s['connection-message']}>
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
