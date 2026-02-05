import React from 'react';
import { useNavigate } from 'react-router-dom';
import { FiChevronLeft } from 'react-icons/fi';
import { UserSignupForm } from '@components/auth/UserSignupForm/UserSignupForm';
import { usePageSEO } from '@hooks/seo';
import { PageHelmet } from '@components/seo';
import './SignupPage.css';

export const UserSignupPage: React.FC = () => {
  const navigate = useNavigate();
  
  // SEO Meta Tags
  const seoData = usePageSEO({
    title: 'Criar Conta | Comprar na Modify',
    description: 'Crie sua conta grátis na Modify. Acesse roupas de marcas independentes brasileiras, salve favoritos e compre com segurança.',
    canonical: '/user/signup',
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
      <div className="signup-page">
        <div className="auth-container">
          <div className="auth-header">
          <button
            type="button"
            onClick={() => navigate('/')}
            className="btn-secondary"
            style={{
              position: 'absolute',
              top: '20px',
              left: '20px'
            }}
          >
            <FiChevronLeft /> Voltar
          </button>
          <h1>MODIFY</h1>
          <p>Marketplace de Moda Único</p>
        </div>
        
        <div className="auth-content">
          <UserSignupForm 
            onSuccess={handleSignupSuccess}
            onError={handleError}
          />
        </div>
        
        <div className="auth-footer">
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

