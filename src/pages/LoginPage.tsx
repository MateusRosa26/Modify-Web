import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { LoginForm } from '../components/LoginForm';
import { SellerSignupForm } from '../components/SellerSignupForm';

export const LoginPage: React.FC = () => {
  const [isSignup, setIsSignup] = useState(false);
  const navigate = useNavigate();

  const handleLoginSuccess = () => {
    navigate('/dashboard');
  };

  const handleSignupSuccess = () => {
    navigate('/dashboard');
  };

  const handleError = (error: string) => {
    console.error('Auth error:', error);
    // Aqui você pode mostrar um toast ou modal de erro
  };

  return (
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
            <LoginForm 
              onSuccess={handleLoginSuccess}
              onError={handleError}
            />
          ) : (
            <SellerSignupForm 
              onSuccess={handleSignupSuccess}
              onError={handleError}
            />
          )}
        </div>
        
        <div className="auth-footer">
          <p>
            Ao continuar, você concorda com nossos{' '}
            <a href="/terms">Termos de Uso</a> e{' '}
            <a href="/privacy">Política de Privacidade</a>
          </p>
        </div>
      </div>
    </div>
  );
};
