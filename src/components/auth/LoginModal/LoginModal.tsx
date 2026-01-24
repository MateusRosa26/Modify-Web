import React from 'react';
import { createPortal } from 'react-dom';
import { useNavigate } from 'react-router-dom';
import { LoginForm } from '@components/auth/LoginForm/LoginForm';
import { ROUTES } from '@constants/routes';
import './LoginModal.css';

interface LoginModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess?: () => void;
}

export const LoginModal: React.FC<LoginModalProps> = ({ isOpen, onClose, onSuccess }) => {
  const navigate = useNavigate();

  const handleSuccess = () => {
    onSuccess?.();
  };

  const handleCriarConta = () => {
    onClose();
    navigate(ROUTES.USER_SIGNUP);
  };

  const handleCadastrarVendedor = () => {
    onClose();
    navigate(ROUTES.SELLER_SIGNUP);
  };

  if (!isOpen) return null;

  return createPortal(
    <div
      className="login-modal-overlay"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-labelledby="login-modal-title"
    >
      <div
        className="login-modal-content"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="login-modal-header">
          <h2 id="login-modal-title">Entrar</h2>
          <button
            type="button"
            onClick={onClose}
            className="login-modal-close"
            aria-label="Fechar"
          >
            ×
          </button>
        </div>
        <div className="login-modal-body">
          <LoginForm onSuccess={handleSuccess} onError={() => {}} />
          <div className="login-modal-divider">
            <span>ou</span>
          </div>
          <button
            type="button"
            className="login-modal-btn login-modal-btn-secondary"
            onClick={handleCriarConta}
          >
            Criar Conta de Usuário
          </button>
          <button
            type="button"
            className="login-modal-btn login-modal-btn-outline"
            onClick={handleCadastrarVendedor}
          >
            Cadastrar como Vendedor
          </button>
        </div>
      </div>
    </div>,
    document.body
  );
};
