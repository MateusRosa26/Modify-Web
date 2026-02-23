import React from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { LoginForm } from '@components/auth/LoginForm';
import { usePageSEO } from '@hooks/seo';
import { PageHelmet } from '@components/seo';
import { supabase } from '@lib/supabase';
import { hasValidPaymentCredentials } from '@utils/auth/check-payment-credentials';
import { ROUTES } from '@constants/routes';
import './LoginPage.css';

export const LoginPage: React.FC = () => {
  const navigate = useNavigate();

  const seoData = usePageSEO({
    title: 'Login | Modify Marketplace',
    description: 'Acesse sua conta no marketplace Modify. Compre roupas de marcas independentes ou gerencie sua loja.',
    canonical: '/login',
    noIndex: true,
  });

  const handleLoginSuccess = async () => {
    await new Promise((resolve) => setTimeout(resolve, 500));

    const { data: { user }, error: userError } = await supabase.auth.getUser();

    if (userError) {
      navigate('/', { replace: true });
      return;
    }

    if (!user) {
      navigate('/', { replace: true });
      return;
    }

    const { data: userData, error: dbError } = await supabase
      .from('users')
      .select('user_type, is_email_verified, mp_connected')
      .eq('id', user.id)
      .single();

    if (dbError) {
      navigate('/', { replace: true });
      return;
    }

    if (userData?.user_type === 'ADMIN') {
      navigate(ROUTES.ADMIN_DASHBOARD, { replace: true });
      return;
    }

    if (userData?.user_type === 'SELLER') {
      if (!userData.is_email_verified) {
        navigate(ROUTES.SELLER_VERIFY_EMAIL, { replace: true });
        return;
      }
      const hasValidCredentials = await hasValidPaymentCredentials(user.id);
      if (!hasValidCredentials) {
        navigate('/seller/signup?step=3', { replace: true });
        return;
      }
      navigate(ROUTES.SELLER_DASHBOARD, { replace: true });
      return;
    }

    if (userData?.user_type === 'CLIENT' || !userData?.user_type) {
      if (!userData?.is_email_verified) {
        navigate(ROUTES.USER_VERIFY_EMAIL, { replace: true });
        return;
      }
    }

    navigate('/', { replace: true });
  };

  const handleError = (_error: string) => {
    // Erro já exibido pelo LoginForm
  };

  return (
    <>
      <PageHelmet seoData={seoData} />
      <div className="login-page-wrap">
        <div className="login-page-card">
          <div className="login-page-header">
            <h2 id="login-page-title">Entrar</h2>
            <Link to="/" className="login-page-back" aria-label="Voltar">
              Voltar
            </Link>
          </div>
          <div className="login-page-body">
            <LoginForm onSuccess={handleLoginSuccess} onError={handleError} />
            <div className="login-page-divider">
              <span>ou</span>
            </div>
            <Link to={ROUTES.USER_SIGNUP} className="login-page-btn">
              Cadastrar como Usuário
            </Link>
            <Link to={ROUTES.SELLER_SIGNUP} className="login-page-btn">
              Cadastrar como Vendedor
            </Link>
          </div>
          <div className="login-page-footer">
            Ao continuar, você concorda com nossos{' '}
            <Link to="/terms">Termos de Uso</Link> e{' '}
            <Link to="/privacy">Política de Privacidade</Link>.
          </div>
        </div>
      </div>
    </>
  );
};
