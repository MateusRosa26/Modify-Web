import { useState, useCallback } from 'react';
import type { AlertType } from '@components/common/AlertModal';

export interface AlertState {
  isOpen: boolean;
  type: AlertType;
  title: string;
  message: string;
}

const initialState: AlertState = {
  isOpen: false,
  type: 'info',
  title: '',
  message: '',
};

export const useAlert = () => {
  const [alert, setAlert] = useState<AlertState>(initialState);

  const showAlert = useCallback((
    title: string,
    message: string,
    type: AlertType = 'info'
  ) => {
    setAlert({
      isOpen: true,
      type,
      title,
      message,
    });
  }, []);

  const closeAlert = useCallback(() => {
    setAlert(prev => ({ ...prev, isOpen: false }));
  }, []);

  const showSuccess = useCallback((title: string, message: string) => {
    showAlert(title, message, 'success');
  }, [showAlert]);

  const showError = useCallback((title: string, message: string) => {
    showAlert(title, message, 'error');
  }, [showAlert]);

  const showInfo = useCallback((title: string, message: string) => {
    showAlert(title, message, 'info');
  }, [showAlert]);

  const showWarning = useCallback((title: string, message: string) => {
    showAlert(title, message, 'warning');
  }, [showAlert]);

  return {
    alert,
    showAlert,
    closeAlert,
    showSuccess,
    showError,
    showInfo,
    showWarning,
  };
};

