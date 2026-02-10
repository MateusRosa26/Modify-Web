import React, { useEffect } from 'react';
import { FiCheckCircle, FiAlertCircle, FiInfo, FiX } from 'react-icons/fi';
import './AlertModal.css';

export type AlertType = 'success' | 'error' | 'info' | 'warning';

export interface AlertModalProps {
  isOpen: boolean;
  type: AlertType;
  title: string;
  message: string;
  onClose: () => void;
  autoClose?: boolean;
  autoCloseDelay?: number; // em milissegundos
  buttonText?: string; // Texto customizado para o botão (padrão: "OK")
  onAction?: () => void; // Callback customizado ao clicar no botão (se não fornecido, usa onClose)
  secondaryButtonText?: string; // Botão secundário (ex.: "Salvar como rascunho")
  onSecondaryAction?: () => void; // Callback do botão secundário
}

export const AlertModal: React.FC<AlertModalProps> = ({
  isOpen,
  type,
  title,
  message,
  onClose,
  autoClose = false,
  autoCloseDelay = 3000,
  buttonText = 'OK',
  onAction,
  secondaryButtonText,
  onSecondaryAction,
}) => {
  useEffect(() => {
    if (isOpen && autoClose) {
      const timer = setTimeout(() => {
        onClose();
      }, autoCloseDelay);

      return () => clearTimeout(timer);
    }
  }, [isOpen, autoClose, autoCloseDelay, onClose]);

  // Fechar ao pressionar ESC
  useEffect(() => {
    const handleEscape = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && isOpen) {
        onClose();
      }
    };

    if (isOpen) {
      document.addEventListener('keydown', handleEscape);
      // Prevenir scroll do body quando modal está aberto
      document.body.style.overflow = 'hidden';
    }

    return () => {
      document.removeEventListener('keydown', handleEscape);
      document.body.style.overflow = 'unset';
    };
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const getIcon = () => {
    switch (type) {
      case 'success':
        return <FiCheckCircle className="alert-icon" />;
      case 'error':
        return <FiAlertCircle className="alert-icon" />;
      case 'warning':
        return <FiAlertCircle className="alert-icon" />;
      case 'info':
        return <FiInfo className="alert-icon" />;
      default:
        return <FiInfo className="alert-icon" />;
    }
  };

  return (
    <div className="alert-modal-overlay" onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div 
        className={`alert-modal-content alert-modal-${type}`}
        onMouseDown={(e) => e.stopPropagation()}
      >
        <button 
          className="alert-modal-close"
          onClick={onClose}
          aria-label="Fechar"
        >
          <FiX />
        </button>
        
        <div className="alert-modal-icon-wrapper">
          {getIcon()}
        </div>
        
        <div className="alert-modal-text">
          <h3 className="alert-modal-title">{title}</h3>
          <p className="alert-modal-message">{message}</p>
        </div>
        
        <div className="alert-modal-buttons">
          {secondaryButtonText && onSecondaryAction ? (
            <>
              <button
                type="button"
                className="alert-modal-button alert-modal-button-secondary"
                onClick={() => {
                  onClose();
                  onSecondaryAction();
                }}
              >
                {secondaryButtonText}
              </button>
              <button
                type="button"
                className="alert-modal-button"
                onClick={() => {
                  if (onAction) {
                    onAction();
                  } else {
                    onClose();
                  }
                }}
              >
                {buttonText}
              </button>
            </>
          ) : (
            <button
              type="button"
              className="alert-modal-button"
              onClick={() => {
                if (onAction) {
                  onAction();
                } else {
                  onClose();
                }
              }}
            >
              {buttonText}
            </button>
          )}
        </div>
      </div>
    </div>
  );
};

