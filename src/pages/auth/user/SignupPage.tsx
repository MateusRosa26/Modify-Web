import React from 'react';
import { useNavigate } from 'react-router-dom';
import { FiChevronLeft } from 'react-icons/fi';
import { UserSignupForm } from '@components/auth/UserSignupForm/UserSignupForm';
import { usePageSEO } from '@hooks/seo';
import { PageHelmet } from '@components/seo';
import s from './SignupPage.module.css';

export const UserSignupPage: React.FC = () => {
  const navigate = useNavigate();

  // SEO Meta Tags
  const seoData = usePageSEO({
    title: 'Criar Conta | Comprar na Modify',
    description: 'Crie sua conta grátis na Modify. Acesse roupas de marcas independentes brasileiras, salve favoritos e compre com segurança.',
    canonical: '/user/signup',
    noIndex: true,
  });

  const handleSignupSuccess = () => {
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

          <div className={s['signup-body']}>
            <UserSignupForm
              onSuccess={handleSignupSuccess}
              onError={handleError}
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
