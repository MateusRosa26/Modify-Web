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
    // Após cadastro, redirecionar para verificação de email (igual ao fluxo do vendedor)
    navigate('/user/verify-email', { replace: true });
  };

  const handleError = (error: string) => {
    console.error('Signup error:', error);
    // Aqui você pode mostrar um toast ou modal de erro
  };

  return (
    <>
      <PageHelmet seoData={seoData} />
      <div className={s['signup-page']}>
        <div className={s['auth-container']}>
          <div className={s['auth-header']}>
          <button
            type="button"
            onClick={() => navigate('/')}
            className={s['signup-header-back']}
          >
            <FiChevronLeft /> Voltar
          </button>
          <h1>MODIFY</h1>
          <p>Marketplace de Moda Único</p>
        </div>

        <div className={s['auth-content']}>
          <UserSignupForm
            onSuccess={handleSignupSuccess}
            onError={handleError}
          />
        </div>

        <div className={s['auth-footer']}>
          <p>
            Já tem uma conta?{' '}
            <a href="/login">Faça login</a>
          </p>
          <p>
            É vendedor?{' '}
            <a href="/seller/signup">Cadastre-se como vendedor</a>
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

