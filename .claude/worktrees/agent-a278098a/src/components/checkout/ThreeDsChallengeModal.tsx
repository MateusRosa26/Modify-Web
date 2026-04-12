import React, { useEffect, useRef, useState } from 'react';

interface Props {
  challengeUrl: string;
  onComplete: () => void;
  onTimeout: () => void;
}

const TIMEOUT_MS = 40 * 60 * 1000; // 40 minutes — MP's limit

export const ThreeDsChallengeModal: React.FC<Props> = ({ challengeUrl, onComplete, onTimeout }) => {
  const [isLoading, setIsLoading] = useState(true);
  const onCompleteRef = useRef(onComplete);
  const onTimeoutRef = useRef(onTimeout);

  // Keep refs current without re-registering listeners
  useEffect(() => { onCompleteRef.current = onComplete; }, [onComplete]);
  useEffect(() => { onTimeoutRef.current = onTimeout; }, [onTimeout]);

  useEffect(() => {
    const handleMessage = (e: MessageEvent) => {
      if (e.data?.status === 'COMPLETE') {
        onCompleteRef.current();
      }
    };

    window.addEventListener('message', handleMessage);
    const timer = setTimeout(() => onTimeoutRef.current(), TIMEOUT_MS);

    return () => {
      window.removeEventListener('message', handleMessage);
      clearTimeout(timer);
    };
  }, []); // only register once

  return (
    <div className="tds-modal__overlay">
      <div className="tds-modal__container">
        <p className="tds-modal__title">Autenticação do banco</p>
        <p className="tds-modal__subtitle">
          Complete a verificação solicitada pelo seu banco para confirmar o pagamento.
        </p>
        {isLoading && (
          <div className="tds-modal__loading">
            <span className="spinner" />
            <span>Carregando autenticação...</span>
          </div>
        )}
        <iframe
          title="Autenticação 3DS"
          src={challengeUrl}
          className="tds-modal__iframe"
          onLoad={() => setIsLoading(false)}
          sandbox="allow-scripts allow-same-origin allow-forms allow-popups"
        />
      </div>
    </div>
  );
};
