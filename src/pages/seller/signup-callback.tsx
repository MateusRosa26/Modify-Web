// =====================================================
// PÁGINA DE CALLBACK DO MERCADO PAGO OAuth
// Processa o retorno da autorização OAuth
// =====================================================

import { useEffect, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { supabase } from "../../lib/supabase";
import { FiCheckCircle, FiXCircle, FiLoader } from "react-icons/fi";
import "./signup.css";

export default function SellerSignupCallback() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const [status, setStatus] = useState<'loading' | 'success' | 'error'>('loading');
  const [message, setMessage] = useState('Processando autorização...');

  useEffect(() => {
    const processCallback = async () => {
      try {
        // Buscar parâmetros da URL (vindos do redirect da Edge Function)
        const success = searchParams.get('success');
        const error = searchParams.get('error');

        // Verificar se houve erro (do MP ou da Edge Function)
        if (error) {
          console.error('Erro na autorização:', error);
          setStatus('error');
          
          // Mensagens de erro mais específicas
          let errorMessage = 'Erro ao processar autorização. Por favor, tente novamente.';
          if (error.includes('missing_params')) {
            errorMessage = 'Parâmetros inválidos. Por favor, tente novamente.';
          } else if (error.includes('invalid_state')) {
            errorMessage = 'Sessão inválida. Por favor, tente novamente.';
          } else if (error.includes('mp_token_error')) {
            errorMessage = 'Erro ao trocar autorização por tokens. Por favor, tente novamente.';
          } else if (error.includes('db_error')) {
            errorMessage = 'Erro ao salvar credenciais. Por favor, tente novamente.';
          } else if (error.includes('server_misconfigured')) {
            errorMessage = 'Erro de configuração do servidor. Por favor, entre em contato com o suporte.';
          }
          
          setMessage(errorMessage);
          setTimeout(() => {
            navigate('/seller/signup?step=3');
          }, 3000);
          return;
        }

        // Verificar se foi bem-sucedido
        if (success === 'true') {
          console.log('✅ Autorização processada com sucesso pela Edge Function');
          
          // Verificar se usuário está autenticado
          const { data: { user } } = await supabase.auth.getUser();
          
          if (!user) {
            setStatus('error');
            setMessage('Usuário não autenticado. Por favor, faça login primeiro.');
            setTimeout(() => {
              navigate('/seller/signup?step=3');
            }, 3000);
            return;
          }

          // Atualizar mp_connected no usuário
          const { error: updateError } = await supabase
            .from('users')
            .update({ 
              mp_connected: true,
              updated_at: new Date().toISOString()
            })
            .eq('id', user.id);

          if (updateError) {
            console.error('Erro ao atualizar mp_connected:', updateError);
            setStatus('error');
            setMessage('Erro ao atualizar status de conexão com Mercado Pago. Por favor, tente novamente.');
            setTimeout(() => {
              navigate('/seller/signup?step=3');
            }, 3000);
            return;
          }

          console.log('✅ Mercado Pago conectado com sucesso!');
          
          setStatus('success');
          setMessage('Mercado Pago conectado com sucesso! Redirecionando...');

          // Redirecionar para dashboard após 2 segundos
          setTimeout(() => {
            navigate('/seller-dashboard');
          }, 2000);
        } else {
          // Sem parâmetros de sucesso ou erro - não deveria acontecer, mas tratar
          console.warn('⚠️ Callback sem parâmetros de sucesso ou erro');
          setStatus('error');
          setMessage('Parâmetros inválidos. Por favor, tente novamente.');
          setTimeout(() => {
            navigate('/seller/signup?step=3');
          }, 3000);
        }

      } catch (err) {
        console.error('Erro inesperado no callback:', err);
        setStatus('error');
        setMessage('Erro inesperado. Por favor, tente novamente.');
        setTimeout(() => {
          navigate('/seller/signup?step=3');
        }, 3000);
      }
    };

    processCallback();
  }, [searchParams, navigate]);

  return (
    <div className="seller-signup-container">
      <div className="seller-signup-content" style={{ textAlign: 'center' }}>
        <div style={{ padding: '40px 20px' }}>
          {status === 'loading' && (
            <>
              <FiLoader className="spinner" style={{ fontSize: '48px', color: '#e6a57e', marginBottom: '16px', animation: 'spin 1s linear infinite' }} />
              <h2 style={{ marginBottom: '12px', color: '#2d3748' }}>Processando autorização...</h2>
              <p style={{ color: '#718096' }}>{message}</p>
            </>
          )}

          {status === 'success' && (
            <>
              <FiCheckCircle style={{ fontSize: '48px', color: '#10b981', marginBottom: '16px' }} />
              <h2 style={{ marginBottom: '12px', color: '#059669' }}>Sucesso!</h2>
              <p style={{ color: '#065f46' }}>{message}</p>
            </>
          )}

          {status === 'error' && (
            <>
              <FiXCircle style={{ fontSize: '48px', color: '#e53e3e', marginBottom: '16px' }} />
              <h2 style={{ marginBottom: '12px', color: '#c53030' }}>Erro</h2>
              <p style={{ color: '#742a2a' }}>{message}</p>
              <button
                className="btn-primary"
                onClick={() => navigate('/seller/signup?step=3')}
                style={{ marginTop: '24px' }}
              >
                Tentar Novamente
              </button>
            </>
          )}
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

