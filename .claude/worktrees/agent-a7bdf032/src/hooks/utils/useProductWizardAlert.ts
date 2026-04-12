// =====================================================
// HOOK PARA GERENCIAR ALERTS DO PRODUCT WIZARD
// =====================================================

import { useState, useCallback } from 'react';

interface AlertState {
  visible: boolean;
  title: string;
  message: string;
  confirmText?: string;
  cancelText?: string;
  onConfirm?: () => void;
  onCancel?: () => void;
  type?: 'warning' | 'error' | 'info' | 'success';
}

export function useProductWizardAlert() {
  const [alertState, setAlertState] = useState<AlertState>({
    visible: false,
    title: '',
    message: '',
    type: 'info'
  });

  const showAlert = useCallback((config: Omit<AlertState, 'visible'>) => {
    setAlertState({
      ...config,
      visible: true
    });
  }, []);

  const hideAlert = useCallback(() => {
    setAlertState(prev => ({
      ...prev,
      visible: false
    }));
  }, []);

  // Métodos de conveniência para tipos específicos
  const showWarning = useCallback((title: string, message: string, onConfirm?: () => void) => {
    showAlert({
      title,
      message,
      type: 'warning',
      confirmText: 'Entendi',
      onConfirm: () => {
        onConfirm?.();
        hideAlert();
      }
    });
  }, [showAlert, hideAlert]);

  const showError = useCallback((title: string, message: string, onConfirm?: () => void) => {
    showAlert({
      title,
      message,
      type: 'error',
      confirmText: 'Tentar Novamente',
      onConfirm: () => {
        onConfirm?.();
        hideAlert();
      }
    });
  }, [showAlert, hideAlert]);

  const showSuccess = useCallback((title: string, message: string, onConfirm?: () => void) => {
    showAlert({
      title,
      message,
      type: 'success',
      confirmText: 'Continuar',
      onConfirm: () => {
        onConfirm?.();
        hideAlert();
      }
    });
  }, [showAlert, hideAlert]);

  const showConfirm = useCallback((
    title: string, 
    message: string, 
    onConfirm: () => void,
    confirmText = 'Confirmar',
    cancelText = 'Cancelar'
  ) => {
    showAlert({
      title,
      message,
      type: 'warning',
      confirmText,
      cancelText,
      onConfirm: () => {
        onConfirm();
        hideAlert();
      },
      onCancel: hideAlert
    });
  }, [showAlert, hideAlert]);

  return {
    alertState,
    showAlert,
    hideAlert,
    showWarning,
    showError,
    showSuccess,
    showConfirm
  };
}
