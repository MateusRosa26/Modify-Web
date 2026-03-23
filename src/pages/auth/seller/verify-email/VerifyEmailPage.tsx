// =====================================================
// PÁGINA DE VERIFICAÇÃO DE EMAIL
// Permite verificar email via token ou código
// Permite reenviar email de verificação
// =====================================================

import { useState, useEffect } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { supabase } from "@lib/supabase";
import { FiMail, FiCheckCircle, FiAlertCircle, FiRefreshCw } from "react-icons/fi";
import s from "../signup/styles/SellerSignup.module.css";

export default function VerifyEmail() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const token = searchParams.get('token');
  const code = searchParams.get('code');
  
  const [email, setEmail] = useState<string>("");
  const [verificationCode, setVerificationCode] = useState<string>("");
  const [isVerifying, setIsVerifying] = useState(false);
  const [isResending, setIsResending] = useState(false);
  const [status, setStatus] = useState<'idle' | 'verifying' | 'success' | 'error' | 'code-required'>('idle');
  const [errorMessage, setErrorMessage] = useState<string>("");
  const [successMessage, setSuccessMessage] = useState<string>("");

  // Verificar se há token na URL
  useEffect(() => {
    if (token) {
      handleTokenVerification(token);
    } else if (code) {
      setVerificationCode(code);
      setStatus('code-required');
    }
  }, [token, code]);

  // Buscar email do usuário logado ou do localStorage
  useEffect(() => {
    const loadEmail = async () => {
      try {
        const { data: { user } } = await supabase.auth.getUser();
        if (user?.email) {
          setEmail(user.email);
        } else {
          // Tentar buscar do localStorage
          const saved = localStorage.getItem("seller_signup_progress");
          if (saved) {
            const progressData = JSON.parse(saved);
            if (progressData.formData?.email) {
              setEmail(progressData.formData.email);
            }
          }
        }
      } catch (error) {
        console.error("Erro ao carregar email:", error);
      }
    };
    
    loadEmail();
  }, []);

  // Verificar token automaticamente
  const handleTokenVerification = async (tokenToVerify: string) => {
    setIsVerifying(true);
    setStatus('verifying');
    setErrorMessage("");
    
    try {
      const { data, error } = await supabase.functions.invoke('verify-email-token', {
        body: {
          token: tokenToVerify,
        }
      });

      if (error) {
        throw error;
      }

      if (data?.success) {
        setStatus('success');
        setSuccessMessage("Email verificado com sucesso! Redirecionando...");
        
        // Atualizar is_email_verified no banco
        const { data: { user } } = await supabase.auth.getUser();
        if (user) {
          await supabase
            .from('users')
            .update({ is_email_verified: true, updated_at: new Date().toISOString() })
            .eq('id', user.id);
        } else {
          // Se não estiver autenticado, tentar fazer login
          // Buscar email do localStorage ou usar o email da URL
          const saved = localStorage.getItem("seller_signup_progress");
          if (saved) {
            const progressData = JSON.parse(saved);
            if (progressData.formData?.email && progressData.formData?.password) {
              const { error: signInError } = await supabase.auth.signInWithPassword({
                email: progressData.formData.email,
                password: progressData.formData.password,
              });
              if (!signInError) {
                console.log("✅ Login realizado após verificação");
              }
            }
          }
        }
        
        // Redirecionar para o passo 3 do cadastro após 2 segundos
        setTimeout(() => {
          navigate('/seller/signup?step=3');
        }, 2000);
      } else {
        throw new Error(data?.error || 'Erro ao verificar email');
      }
    } catch (error: any) {
      console.error("Erro ao verificar token:", error);
      setStatus('error');
      setErrorMessage(error.message || "Erro ao verificar email. Tente novamente ou use o código de verificação.");
    } finally {
      setIsVerifying(false);
    }
  };

  // Verificar código manualmente
  const handleCodeVerification = async () => {
    if (!verificationCode || verificationCode.length !== 6) {
      setErrorMessage("Por favor, insira um código de 6 dígitos");
      return;
    }

    setIsVerifying(true);
    setStatus('verifying');
    setErrorMessage("");
    
    try {
      const { data, error } = await supabase.functions.invoke('verify-email-code', {
        body: {
          code: verificationCode,
          email: email,
        }
      });

      if (error) {
        throw error;
      }

      if (data?.success) {
        setStatus('success');
        setSuccessMessage("Email verificado com sucesso! Redirecionando...");
        
        // Atualizar is_email_verified no banco
        const { data: { user } } = await supabase.auth.getUser();
        if (user) {
          await supabase
            .from('users')
            .update({ is_email_verified: true, updated_at: new Date().toISOString() })
            .eq('id', user.id);
        } else {
          // Se não estiver autenticado, tentar fazer login
          // Buscar email do localStorage ou usar o email da página
          const saved = localStorage.getItem("seller_signup_progress");
          if (saved) {
            const progressData = JSON.parse(saved);
            if (progressData.formData?.email && progressData.formData?.password) {
              const { error: signInError } = await supabase.auth.signInWithPassword({
                email: progressData.formData.email,
                password: progressData.formData.password,
              });
              if (!signInError) {
                console.log("✅ Login realizado após verificação");
              }
            }
          } else if (email) {
            // Tentar buscar senha do localStorage ou pedir para fazer login
            console.warn("⚠️ Senha não encontrada, usuário precisará fazer login manualmente");
          }
        }
        
        // Redirecionar para o passo 3 do cadastro após 2 segundos
        setTimeout(() => {
          navigate('/seller/signup?step=3');
        }, 2000);
      } else {
        throw new Error(data?.error || 'Código inválido ou expirado');
      }
    } catch (error: any) {
      console.error("Erro ao verificar código:", error);
      setStatus('error');
      setErrorMessage(error.message || "Código inválido. Verifique e tente novamente.");
    } finally {
      setIsVerifying(false);
    }
  };

  // Reenviar email de verificação
  const handleResendEmail = async () => {
    if (!email) {
      setErrorMessage("Email não encontrado. Por favor, faça login novamente.");
      return;
    }

    setIsResending(true);
    setErrorMessage("");
    setSuccessMessage("");
    
    try {
      const { data, error } = await supabase.functions.invoke('resend-verification-email', {
        body: {
          email: email,
        }
      });

      if (error) {
        throw error;
      }

      if (data?.success) {
        setSuccessMessage("Email de verificação reenviado! Verifique sua caixa de entrada.");
      } else {
        throw new Error(data?.error || 'Erro ao reenviar email');
      }
    } catch (error: any) {
      console.error("Erro ao reenviar email:", error);
      setErrorMessage(error.message || "Erro ao reenviar email. Tente novamente mais tarde.");
    } finally {
      setIsResending(false);
    }
  };

  return (
    <div className={s['seller-signup-container']}>
      <div className={s['seller-signup-content']} style={{ maxWidth: '500px' }}>
        <div className={s['signup-header']}>
          <h1 className={s['signup-title']}>Verificar Email</h1>
          <p className={s['signup-subtitle']}>Confirme seu endereço de email para continuar</p>
        </div>

        {status === 'success' && (
          <div className={`${s['info-box']} ${s['info-success']}`} style={{ marginBottom: '20px' }}>
            <div className={s['info-header']}>
              <FiCheckCircle className={s['info-icon']} />
              <h3 className={s['info-title']}>Email Verificado!</h3>
            </div>
            <p className={s['info-text']}>{successMessage}</p>
          </div>
        )}

        {status === 'error' && (
          <div className={`${s['info-box']} ${s['info-warning']}`} style={{ marginBottom: '20px' }}>
            <div className={s['info-header']}>
              <FiAlertCircle className={s['info-icon']} />
              <h3 className={s['info-title']}>Erro na Verificação</h3>
            </div>
            <p className={s['info-text']}>{errorMessage}</p>
          </div>
        )}

        {successMessage && status !== 'success' && (
          <div className={`${s['info-box']} ${s['info-primary']}`} style={{ marginBottom: '20px' }}>
            <p className={s['info-text']}>{successMessage}</p>
          </div>
        )}

        {status === 'code-required' || (!token && status !== 'success') && (
          <div className={s['seller-signup-step']}>
            <div className={`${s['info-box']} ${s['info-neutral']}`} style={{ marginBottom: '20px' }}>
              <div className={s['info-header']}>
                <FiMail className={s['info-icon']} />
                <h3 className={s['info-title']}>Código de Verificação</h3>
              </div>
              <p className={s['info-text']}>
                Digite o código de 6 dígitos que enviamos para <strong>{email || 'seu email'}</strong>
              </p>
            </div>

            <div className={s['form-group']}>
              <label className={s['form-label']}>Código de Verificação</label>
              <input
                type="text"
                className={s['form-input']}
                placeholder="000000"
                value={verificationCode}
                onChange={(e) => {
                  const value = e.target.value.replace(/\D/g, '').substring(0, 6);
                  setVerificationCode(value);
                  setErrorMessage("");
                }}
                maxLength={6}
                style={{
                  textAlign: 'center',
                  fontSize: '24px',
                  letterSpacing: '8px',
                  fontFamily: 'monospace'
                }}
              />
            </div>

            <div className={s['verify-email-step-actions']} style={{ marginTop: '20px' }}>
              <button
                type="button"
                className={s['btn-primary']}
                onClick={handleCodeVerification}
                disabled={isVerifying || verificationCode.length !== 6}
              >
                {isVerifying ? 'Verificando...' : 'Verificar Código'}
              </button>
            </div>
          </div>
        )}

        {status === 'verifying' && (
          <div className={`${s['info-box']} ${s['info-primary']}`} style={{ marginBottom: '20px' }}>
            <div className={s['info-header']}>
              <FiRefreshCw className={s['info-icon']} style={{ animation: 'spin 1s linear infinite' }} />
              <h3 className={s['info-title']}>Verificando...</h3>
            </div>
            <p className={s['info-text']}>Aguarde enquanto verificamos seu email.</p>
          </div>
        )}

        {status !== 'success' && (
          <div style={{ marginTop: '30px', textAlign: 'center' }}>
            <p style={{ marginBottom: '15px', color: '#666' }}>
              Não recebeu o email?
            </p>
            <button
              type="button"
              className={s['btn-secondary']}
              onClick={handleResendEmail}
              disabled={isResending || !email}
              style={{ width: '100%' }}
            >
              {isResending ? (
                <>
                  <FiRefreshCw style={{ animation: 'spin 1s linear infinite', marginRight: '8px' }} />
                  Reenviando...
                </>
              ) : (
                <>
                  <FiMail style={{ marginRight: '8px' }} />
                  Reenviar Email
                </>
              )}
            </button>
          </div>
        )}

        <div className={s['signup-footer']} style={{ marginTop: '30px' }}>
          <button
            type="button"
            className={s['footer-link']}
            onClick={() => navigate('/seller/signup')}
          >
            ← Voltar ao Cadastro
          </button>
        </div>
      </div>

      <style>{`
        @keyframes spin {
          from { transform: rotate(0deg); }
          to { transform: rotate(360deg); }
        }
      `}</style>
    </div>
  );
}

