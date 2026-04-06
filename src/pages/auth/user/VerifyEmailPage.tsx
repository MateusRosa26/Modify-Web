/**
 * Página de verificação de email - Usuário comprador
 * Permite verificar email via token ou código de 6 dígitos
 * Reutiliza as mesmas Edge Functions do vendedor: verify-email-token, verify-email-code, resend-verification-email
 */

import { useState, useEffect } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { supabase } from '@lib/supabase';
import { FiMail, FiCheckCircle, FiAlertCircle, FiRefreshCw } from 'react-icons/fi';
import { ROUTES } from '@constants/routes';
import s from './VerifyEmailPage.module.css';

const USER_VERIFY_EMAIL_KEY = 'user_verify_email';

export const UserVerifyEmailPage: React.FC = () => {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const token = searchParams.get('token');
  const code = searchParams.get('code');

  const [email, setEmail] = useState<string>('');
  const [verificationCode, setVerificationCode] = useState<string>('');
  const [isVerifying, setIsVerifying] = useState(false);
  const [isResending, setIsResending] = useState(false);
  const [status, setStatus] = useState<'idle' | 'verifying' | 'success' | 'error' | 'code-required'>('idle');
  const [errorMessage, setErrorMessage] = useState<string>('');
  const [successMessage, setSuccessMessage] = useState<string>('');
  const [isAffiliateSignup] = useState(() => {
    const flag = localStorage.getItem('affiliate_signup');
    if (flag === 'true') {
      localStorage.removeItem('affiliate_signup');
      return true;
    }
    return false;
  });

  useEffect(() => {
    if (token) {
      handleTokenVerification(token);
    } else if (code) {
      setVerificationCode(code);
      setStatus('code-required');
    }
  }, [token, code]);

  useEffect(() => {
    const loadEmail = async () => {
      try {
        const { data: { user } } = await supabase.auth.getUser();
        if (user?.email) {
          setEmail(user.email);
        } else {
          const saved = localStorage.getItem(USER_VERIFY_EMAIL_KEY);
          if (saved) setEmail(saved);
        }
      } catch (error) {
        console.error('Erro ao carregar email:', error);
      }
    };
    loadEmail();
  }, []);

  const handleTokenVerification = async (tokenToVerify: string) => {
    setIsVerifying(true);
    setStatus('verifying');
    setErrorMessage('');

    try {
      const { data, error } = await supabase.functions.invoke('verify-email-token', {
        body: { token: tokenToVerify }
      });

      if (error) throw error;

      if (data?.success) {
        setStatus('success');
        setSuccessMessage('Email verificado com sucesso! Redirecionando...');

        const { data: { user } } = await supabase.auth.getUser();
        if (user) {
          await supabase
            .from('users')
            .update({ is_email_verified: true, updated_at: new Date().toISOString() })
            .eq('id', user.id);
        }

        setTimeout(() => navigate(ROUTES.HOME, { replace: true }), 2000);
      } else {
        throw new Error(data?.error || 'Erro ao verificar email');
      }
    } catch (error: unknown) {
      setStatus('error');
      setErrorMessage(error instanceof Error ? error.message : 'Erro ao verificar email. Tente novamente ou use o código.');
    } finally {
      setIsVerifying(false);
    }
  };

  const handleCodeVerification = async () => {
    if (!verificationCode || verificationCode.length !== 6) {
      setErrorMessage('Por favor, insira um código de 6 dígitos');
      return;
    }

    setIsVerifying(true);
    setStatus('verifying');
    setErrorMessage('');

    try {
      const { data, error } = await supabase.functions.invoke('verify-email-code', {
        body: { code: verificationCode, email }
      });

      if (error) throw error;

      if (data?.success) {
        setStatus('success');
        setSuccessMessage('Email verificado com sucesso! Redirecionando...');

        const { data: { user } } = await supabase.auth.getUser();
        if (user) {
          await supabase
            .from('users')
            .update({ is_email_verified: true, updated_at: new Date().toISOString() })
            .eq('id', user.id);
        }

        setTimeout(() => navigate(ROUTES.HOME, { replace: true }), 2000);
      } else {
        throw new Error(data?.error || 'Código inválido ou expirado');
      }
    } catch (error: unknown) {
      setStatus('error');
      setErrorMessage(error instanceof Error ? error.message : 'Código inválido. Verifique e tente novamente.');
    } finally {
      setIsVerifying(false);
    }
  };

  const handleResendEmail = async () => {
    if (!email) {
      setErrorMessage('Email não encontrado. Faça login ou cadastre-se novamente.');
      return;
    }

    setIsResending(true);
    setErrorMessage('');
    setSuccessMessage('');

    try {
      const { data, error } = await supabase.functions.invoke('resend-verification-email', {
        body: { email }
      });

      if (error) throw error;

      if (data?.success) {
        setSuccessMessage('Email de verificação reenviado! Verifique sua caixa de entrada.');
      } else {
        throw new Error(data?.error || 'Erro ao reenviar email');
      }
    } catch (error: unknown) {
      setErrorMessage(error instanceof Error ? error.message : 'Erro ao reenviar email. Tente novamente.');
    } finally {
      setIsResending(false);
    }
  };

  return (
    <div className={s['user-verify-email-page']}>
      <div className={s['user-verify-email-card']}>
        <h1 className={s['user-verify-email-title']}>Verificar Email</h1>
        <p className={s['user-verify-email-subtitle']}>Confirme seu endereço de email para ativar sua conta</p>

        {isAffiliateSignup && (
          <div style={{ margin: '0 0 1rem', padding: '0.75rem 1rem', background: '#d1fae5', borderRadius: 8, fontSize: '0.875rem', color: '#065f46', textAlign: 'center' }}>
            Seu pedido para ser afiliado foi enviado para analise. Voce recebera um email quando for aprovado.
          </div>
        )}

        {status === 'success' && (
          <div className={`${s['user-verify-email-alert']} ${s['user-verify-email-alert-success']}`}>
            <FiCheckCircle />
            <p>{successMessage}</p>
          </div>
        )}

        {status === 'error' && (
          <div className={`${s['user-verify-email-alert']} ${s['user-verify-email-alert-error']}`}>
            <FiAlertCircle />
            <p>{errorMessage}</p>
          </div>
        )}

        {successMessage && status !== 'success' && (
          <div className={`${s['user-verify-email-alert']} ${s['user-verify-email-alert-info']}`}>
            <p>{successMessage}</p>
          </div>
        )}

        {(status === 'code-required' || (!token && status !== 'success')) && (
          <div className={s['user-verify-email-form']}>
            <div className={s['user-verify-email-info']}>
              <FiMail />
              <p>Digite o código de 6 dígitos que enviamos para <strong>{email || 'seu email'}</strong></p>
            </div>

            <label className={s['user-verify-email-label']}>Código de Verificação</label>
            <input
              type="text"
              className={s['user-verify-email-input']}
              placeholder="000000"
              value={verificationCode}
              onChange={(e) => {
                const value = e.target.value.replace(/\D/g, '').substring(0, 6);
                setVerificationCode(value);
                setErrorMessage('');
              }}
              maxLength={6}
            />

            <button
              type="button"
              className={s['user-verify-email-btn-primary']}
              onClick={handleCodeVerification}
              disabled={isVerifying || verificationCode.length !== 6}
            >
              {isVerifying ? 'Verificando...' : 'Verificar Código'}
            </button>
          </div>
        )}

        {status === 'verifying' && (
          <div className={`${s['user-verify-email-alert']} ${s['user-verify-email-alert-info']}`}>
            <FiRefreshCw className={s['user-verify-email-spin']} />
            <p>Verificando seu email...</p>
          </div>
        )}

        {status !== 'success' && (
          <div className={s['user-verify-email-resend']}>
            <p>Não recebeu o email?</p>
            <button
              type="button"
              className={s['user-verify-email-btn-secondary']}
              onClick={handleResendEmail}
              disabled={isResending || !email}
            >
              {isResending ? 'Reenviando...' : 'Reenviar Email'}
            </button>
          </div>
        )}

        <div className={s['user-verify-email-footer']}>
          <button
            type="button"
            className={s['user-verify-email-link']}
            onClick={() => navigate(ROUTES.HOME)}
          >
            ← Voltar ao início
          </button>
          <button
            type="button"
            className={s['user-verify-email-link']}
            onClick={() => navigate(ROUTES.USER_LOGIN)}
          >
            Já tenho conta - Entrar
          </button>
        </div>
      </div>
    </div>
  );
};
