import React, { useState } from 'react';
import { useAuth } from '@hooks/auth/useAuth';
import { validateEmailForLogin, validatePasswordForLogin } from '@utils/validation';
import { GoogleIcon } from '@components/auth/GoogleIcon';
import s from './LoginForm.module.css';

interface LoginFormProps {
  onSuccess?: () => void;
  onError?: (error: string) => void;
}

export const LoginForm: React.FC<LoginFormProps> = ({ onSuccess, onError }) => {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  
  const { signIn, signInWithGoogle } = useAuth();

  const validateForm = () => {
    const newErrors: Record<string, string> = {};
    
    const emailValidation = validateEmailForLogin(email);
    if (!emailValidation.isValid) {
      newErrors.email = emailValidation.error || 'Email inválido';
    }
    
    const passwordValidation = validatePasswordForLogin(password);
    if (!passwordValidation.isValid) {
      newErrors.password = passwordValidation.error || 'Senha inválida';
    }
    
    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    
    if (!validateForm()) {
      return;
    }
    
    setLoading(true);
    setErrors({});
    
    try {
      const { error } = await signIn(email, password);
      
      if (error) {
        setErrors({ general: error.message });
        onError?.(error.message);
      } else {
        onSuccess?.();
      }
    } catch (_error) {
      const errorMessage = 'Erro inesperado. Tente novamente.';
      setErrors({ general: errorMessage });
      onError?.(errorMessage);
    } finally {
      setLoading(false);
    }
  };

  const handleGoogleLogin = async () => {
    setErrors({});
    const { error } = await signInWithGoogle();
    if (error) {
      setErrors({ general: error.message || 'Erro ao conectar com Google' });
    }
  };

  return (
    <form onSubmit={handleSubmit} className={s['login-form']}>
      <button
        type="button"
        onClick={handleGoogleLogin}
        className={s['google-btn']}
      >
        <GoogleIcon />
        Entrar com Google
      </button>

      <div className={s['divider']}>
        <span>ou</span>
      </div>

      <div className="form-group">
        <label htmlFor="email">Email</label>
        <input
          type="email"
          id="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          className={errors.email ? s.error : ''}
          placeholder="seu@email.com"
          required
        />
        {errors.email && <span className="error-message">{errors.email}</span>}
      </div>

      <div className="form-group">
        <label htmlFor="password">Senha</label>
        <input
          type="password"
          id="password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          className={errors.password ? s.error : ''}
          placeholder="Sua senha"
          required
        />
        {errors.password && <span className="error-message">{errors.password}</span>}
      </div>

      {errors.general && (
        <div className={`error-message ${s['general-error']}`}>
          {errors.general}
        </div>
      )}

      <button
        type="submit"
        disabled={loading}
        className={`${s['login-button']}${loading ? ` ${s['login-button--loading']}` : ''}`}
        data-cta-id="auth-login-submit"
      >
        {loading ? <><span className={s['btn-spinner']} />Entrando...</> : 'Entrar'}
      </button>
    </form>
  );
};
