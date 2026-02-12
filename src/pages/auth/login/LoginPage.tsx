import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { LoginForm } from '@components/auth/LoginForm';
import { SellerSignupForm } from '@components/auth/SellerSignupForm';
import { usePageSEO } from '@hooks/seo';
import { PageHelmet } from '@components/seo';
import { supabase } from '@lib/supabase';
import { hasValidPaymentCredentials } from '@utils/auth/check-payment-credentials';
import { ROUTES } from '@constants/routes';

export const LoginPage: React.FC = () => {
  const [isSignup, setIsSignup] = useState(false);
  const navigate = useNavigate();
  
  // SEO Meta Tags
  const seoData = usePageSEO({
    title: 'Login | Modify Marketplace',
    description: 'Acesse sua conta no marketplace Modify. Compre roupas de marcas independentes ou gerencie sua loja.',
    canonical: '/login',
    noIndex: true, // Páginas de login não precisam ser indexadas
  });

  const handleLoginSuccess = async () => {
    console.log('🔐 handleLoginSuccess: Iniciando verificação pós-login...');
    
    // Aguardar um pouco para garantir que a sessão foi estabelecida
    await new Promise(resolve => setTimeout(resolve, 500));
    
    // Verificar se usuário está autenticado
    const { data: { user }, error: userError } = await supabase.auth.getUser();
    
    if (userError) {
      console.error('❌ Erro ao obter usuário:', userError);
      navigate('/', { replace: true });
      return;
    }
    
    if (!user) {
      console.warn('⚠️ Usuário não encontrado após login, redirecionando para home...');
      navigate('/', { replace: true });
      return;
    }

    console.log('✅ Usuário autenticado:', user.id, user.email);

    // Buscar dados do usuário na tabela public.users
    const { data: userData, error: dbError } = await supabase
      .from('users')
      .select('user_type, is_email_verified, mp_connected')
      .eq('id', user.id)
      .single();

    if (dbError) {
      console.error('❌ Erro ao buscar dados do usuário:', dbError);
      // Em caso de erro, redirecionar para home
      navigate('/', { replace: true });
      return;
    }

    console.log('📊 Dados do usuário:', {
      user_type: userData?.user_type,
      is_email_verified: userData?.is_email_verified,
      mp_connected: userData?.mp_connected
    });

    // Verificar se é administrador (ADMIN) → área admin
    if (userData?.user_type === 'ADMIN') {
      console.log('✅ Admin, redirecionando para área administrativa...');
      navigate(ROUTES.ADMIN_DASHBOARD, { replace: true });
      return;
    }

    // Verificar se é vendedor (SELLER)
    if (userData?.user_type === 'SELLER') {
      // Verificar se email está verificado
      if (!userData.is_email_verified) {
        console.log('⚠️ Email não verificado, redirecionando para verificação...');
        navigate(ROUTES.SELLER_VERIFY_EMAIL, { replace: true });
        return;
      }

      // Verificar se tem payment credentials válidas
      const hasValidCredentials = await hasValidPaymentCredentials(user.id);
      
      if (!hasValidCredentials) {
        // Não tem credentials válidas, redirecionar para tela de vinculação (passo 3)
        console.log('⚠️ Usuário logado mas não tem payment credentials válidas. Redirecionando para vinculação...');
        navigate('/seller/signup?step=3', { replace: true });
        return;
      }

      // Tudo OK, redirecionar para dashboard do vendedor
      console.log('✅ Tudo OK, redirecionando para Dashboard do vendedor...');
      navigate(ROUTES.SELLER_DASHBOARD, { replace: true });
      return;
    }

    // Se for usuário comprador (CLIENT) ou tipo indefinido: exigir verificação de email
    if (userData?.user_type === 'CLIENT' || !userData?.user_type) {
      if (!userData?.is_email_verified) {
        console.log('⚠️ Email não verificado, redirecionando para página de verificação...');
        navigate(ROUTES.USER_VERIFY_EMAIL, { replace: true });
        return;
      }
    }

    console.log('ℹ️ Usuário autenticado, redirecionando...');
    navigate('/', { replace: true });
  };

  const handleSignupSuccess = () => {
    navigate('/', { replace: true });
  };

  const handleError = (error: string) => {
    console.error('Auth error:', error);
    // Aqui você pode mostrar um toast ou modal de erro
  };

  return (
    <>
      <PageHelmet seoData={seoData} />
      <div className="login-page">
        <div className="auth-container">
          <div className="auth-header">
          <h1>MODIFY</h1>
          <p>Marketplace de Moda Único</p>
        </div>
        
        <div className="auth-tabs">
          <button 
            className={!isSignup ? 'active' : ''}
            onClick={() => setIsSignup(false)}
          >
            Entrar
          </button>
          <button 
            className={isSignup ? 'active' : ''}
            onClick={() => setIsSignup(true)}
          >
            Cadastrar como Vendedor
          </button>
        </div>
        
        <div className="auth-content">
          {!isSignup ? (
            <>
              <LoginForm 
                onSuccess={handleLoginSuccess}
                onError={handleError}
              />
              <div style={{ marginTop: '20px', textAlign: 'center' }}>
                <button
                  type="button"
                  onClick={() => navigate('/user/signup')}
                  style={{
                    width: '100%',
                    padding: '12px',
                    backgroundColor: '#e6a57e',
                    color: 'white',
                    border: 'none',
                    borderRadius: '8px',
                    fontSize: '16px',
                    fontWeight: '600',
                    cursor: 'pointer',
                    transition: 'background-color 0.2s ease-in-out'
                  }}
                  onMouseOver={(e) => e.currentTarget.style.backgroundColor = '#d4956b'}
                  onMouseOut={(e) => e.currentTarget.style.backgroundColor = '#e6a57e'}
                >
                  Criar Conta de Usuário
                </button>
              </div>
            </>
          ) : (
            <SellerSignupForm 
              onSuccess={handleSignupSuccess}
              onError={handleError}
            />
          )}
        </div>
        
        <div className="auth-footer">
          <p>
            Não tem uma conta?{' '}
            <a href="/user/signup">Cadastre-se</a>
          </p>
          <p>
            Ao continuar, você concorda com nossos{' '}
            <a href="/terms">Termos de Uso</a> e{' '}
            <a href="/privacy">Política de Privacidade</a>
          </p>
        </div>
      </div>
    </div>
    </>
  );
};
