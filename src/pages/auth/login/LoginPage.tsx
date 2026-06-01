import React from 'react';
import { useNavigate, useLocation, Link } from 'react-router-dom';
import { LoginForm } from '@components/auth/LoginForm';
import { usePageSEO } from '@hooks/seo';
import { PageHelmet } from '@components/seo';
import { supabase } from '@lib/supabase';
import { hasValidPaymentCredentials } from '@utils/auth/check-payment-credentials';
import { ROUTES } from '@constants/routes';
import s from './LoginPage.module.css';

export const LoginPage: React.FC = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const rawRedirect = (location.state as { from?: string })?.from;
  const redirectTo = rawRedirect && rawRedirect.startsWith('/') && !rawRedirect.startsWith('//') ? rawRedirect : null;

  const seoData = usePageSEO({
    title: 'Login | Modify Marketplace',
    description: 'Acesse sua conta no marketplace Modify. Compre roupas de marcas independentes ou gerencie sua loja.',
    canonical: '/entrar',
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
      navigate(ROUTES.ADMIN, { replace: true });
      return;
    }

    if (userData?.user_type === 'SELLER') {
      if (!userData.is_email_verified) {
        navigate(ROUTES.SELL_VERIFY, { replace: true });
        return;
      }
      const hasValidCredentials = await hasValidPaymentCredentials(user.id);
      if (!hasValidCredentials) {
        navigate('/vender?step=3', { replace: true });
        return;
      }
      navigate(ROUTES.SELLER, { replace: true });
      return;
    }

    if (userData?.user_type === 'CLIENT' || !userData?.user_type) {
      if (!userData?.is_email_verified) {
        navigate(ROUTES.SIGNUP_VERIFY, { replace: true });
        return;
      }
    }

    navigate(redirectTo || '/', { replace: true });
  };

  const handleError = (_error: string) => {
    // Erro já exibido pelo LoginForm
  };

  return (
    <>
      <PageHelmet seoData={seoData} />
      <div className={s['login-page-wrap']}>
        <div className={s['login-page-card']}>
          <div className={s['login-page-brand']}>
            <Link to="/" className={s['login-page-wordmark']}>Modify</Link>
            <p className={s['login-page-tagline']}>Moda autoral brasileira</p>
          </div>

          <div className={s['login-page-header']}>
            <h2 id="login-page-title">Entrar na conta</h2>
          </div>

          <div className={s['login-page-body']}>
            <LoginForm onSuccess={handleLoginSuccess} onError={handleError} />
            <div className={s['login-page-divider']}>
              <span>Não tem conta?</span>
            </div>
            <div className={s['login-page-signup-links']}>
              <Link to={ROUTES.SIGNUP} className={`${s['login-page-btn']} ${s['login-page-btn--user']}`}>
                Cadastrar como Comprador
              </Link>
              <Link to={ROUTES.SELL} className={`${s['login-page-btn']} ${s['login-page-btn--seller']}`}>
                Quero vender na Modify
              </Link>
            </div>
          </div>

          <div className={s['login-page-footer']}>
            <Link to="/" className={s['login-page-back']}>← Voltar ao site</Link>
            <span className={s['login-page-footer-sep']}>·</span>
            <Link to="/terms">Termos de Uso</Link>
            <span className={s['login-page-footer-sep']}>·</span>
            <Link to="/privacy">Privacidade</Link>
          </div>
        </div>
      </div>
    </>
  );
};
