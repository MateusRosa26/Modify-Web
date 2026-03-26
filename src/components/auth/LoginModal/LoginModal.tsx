import React from 'react';
import { createPortal } from 'react-dom';
import { useNavigate } from 'react-router-dom';
import { LoginForm } from '@components/auth/LoginForm/LoginForm';
import { ROUTES } from '@constants/routes';
import s from './LoginModal.module.css';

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
      className={s['login-modal-overlay']}
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      role="dialog"
      aria-modal="true"
      aria-labelledby="login-modal-title"
    >
      <div
        className={s['login-modal-content']}
        onMouseDown={(e) => e.stopPropagation()}
      >
        <div className={s['login-modal-header']}>
          <h2 id="login-modal-title">Entrar</h2>
          <button
            type="button"
            onClick={onClose}
            className={s['login-modal-close']}
            aria-label="Fechar"
          >
            ×
          </button>
        </div>
        <div className={s['login-modal-body']}>
          <LoginForm onSuccess={handleSuccess} onError={() => {}} />
          <div className={s['login-modal-divider']}>
            <span>ou</span>
          </div>
          <button
            type="button"
            className={`${s['login-modal-btn']} ${s['login-modal-btn-secondary']}`}
            onClick={handleCriarConta}
          >
            Cadastrar como Usuário
          </button>
          <button
            type="button"
            className={`${s['login-modal-btn']} ${s['login-modal-btn-outline']}`}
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
