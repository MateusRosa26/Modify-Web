import React from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { FiChevronLeft } from 'react-icons/fi';
import { UserSignupForm } from '@components/auth/UserSignupForm/UserSignupForm';
import { usePageSEO } from '@hooks/seo';
import { getSavedReferralCode } from '@hooks/referral/use-referral-tracking';
import { PageHelmet } from '@components/seo';
import { useAuth } from '@contexts/AuthContext';
import { GoogleIcon } from '@components/auth/GoogleIcon';
import s from './SignupPage.module.css';

export const UserSignupPage: React.FC = () => {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const { signInWithGoogle } = useAuth();
  const isAffiliate = searchParams.get('affiliate') === 'true';
  const savedReferralCode = getSavedReferralCode();

  // SEO Meta Tags
  const seoData = usePageSEO({
    title: 'Criar Conta | Comprar na Modify',
    description: 'Crie sua conta grátis na Modify. Acesse roupas de marcas independentes brasileiras, salve favoritos e compre com segurança.',
    canonical: '/user/signup',
    noIndex: true,
  });

  const handleSignupSuccess = () => {
    if (isAffiliate) {
      localStorage.setItem('affiliate_signup', 'true');
    }
    navigate('/cadastro/verificar-email', { replace: true });
  };

  const handleError = (error: string) => {
    console.error('Signup error:', error);
  };

  return (
    <>
      <PageHelmet seoData={seoData} />
      <div className={s['signup-container']}>
        <div className={s['signup-content']}>
          <div className={s['signup-header']}>
            <div className={s['signup-title-row']}>
              <button
                type="button"
                onClick={() => navigate('/')}
                className={s['back-arrow']}
                aria-label="Voltar"
              >
                <FiChevronLeft size={20} />
              </button>
              <h1 className={s['signup-title']}>MODIFY</h1>
            </div>
            <p className={s['signup-subtitle']}>Marketplace de Moda Único</p>
          </div>

          {isAffiliate && (
            <div style={{ margin: '0 1.5rem 1rem', padding: '0.75rem 1rem', background: '#fef3c7', borderRadius: 8, fontSize: '0.875rem', color: '#92400e' }}>
              Apos criar sua conta, seu pedido de afiliado sera enviado para analise automaticamente.
            </div>
          )}

          <div className={s['signup-body']}>
            <button
              type="button"
              onClick={() => signInWithGoogle()}
              className={s['google-btn']}
            >
              <GoogleIcon />
              Cadastrar com Google
            </button>
            <div className={s['divider-or']}><span>ou</span></div>
            <UserSignupForm
              onSuccess={handleSignupSuccess}
              onError={handleError}
              isAffiliate={isAffiliate}
              referralCode={savedReferralCode || undefined}
            />
          </div>

          <div className={s['signup-footer']}>
            <div className={s['footer-row']}>
              <span className={s['footer-text']}>Já tem uma conta?</span>
              <a href="/entrar" className={s['footer-link']}>Faça login</a>
            </div>
            <div className={s['footer-row']}>
              <span className={s['footer-text']}>É vendedor?</span>
              <a href="/vender" className={s['footer-link']}>Cadastre-se como vendedor</a>
            </div>
          </div>
        </div>
      </div>
    </>
  );
};
