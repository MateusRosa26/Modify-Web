import React, { useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '@hooks/auth';
import { useCart } from '@contexts/CartContext';
import { useCheckout } from '@hooks/checkout';
import { CheckoutStepIndicator } from '@components/checkout';
import { ROUTES } from '@constants/routes';
import './CheckoutPage.css';

export const CheckoutPage: React.FC = () => {
  const { user, loading: authLoading } = useAuth();
  const { cartItems } = useCart();
  const navigate = useNavigate();
  const { currentStep, totalSteps, nextStep, previousStep } = useCheckout();

  // Redirecionar se não estiver autenticado
  useEffect(() => {
    if (!authLoading && !user) {
      navigate(ROUTES.USER_LOGIN, { 
        state: { from: '/checkout' },
        replace: true 
      });
    }
  }, [user, authLoading, navigate]);

  // Redirecionar se carrinho estiver vazio
  useEffect(() => {
    if (cartItems.length === 0 && !authLoading) {
      navigate(ROUTES.HOME, { replace: true });
    }
  }, [cartItems.length, authLoading, navigate]);

  if (authLoading) {
    return (
      <div className="checkout-loading">
        <p>Carregando...</p>
      </div>
    );
  }

  if (!user) {
    return null; // Será redirecionado pelo useEffect
  }

  if (cartItems.length === 0) {
    return null; // Será redirecionado pelo useEffect
  }

  return (
    <div className="checkout-page">
      <div className="checkout-container">
        <h1 className="checkout-title">Finalizar Compra</h1>
        
        <CheckoutStepIndicator 
          currentStep={currentStep} 
          totalSteps={totalSteps} 
        />

        <div className="checkout-content">
          <div className="checkout-main">
            {/* Conteúdo dos steps será implementado nas próximas fases */}
            <div className="checkout-step-content">
              <h2>Step {currentStep}</h2>
              <p>Conteúdo do step {currentStep} será implementado nas próximas fases.</p>
            </div>

            <div className="checkout-navigation">
              {currentStep > 1 && (
                <button 
                  className="btn-secondary" 
                  onClick={previousStep}
                >
                  Voltar
                </button>
              )}
              {currentStep < totalSteps && (
                <button 
                  className="btn-primary" 
                  onClick={nextStep}
                >
                  Continuar
                </button>
              )}
            </div>
          </div>

          <div className="checkout-sidebar">
            {/* Resumo do pedido será implementado nas próximas fases */}
            <div className="checkout-summary">
              <h3>Resumo do Pedido</h3>
              <p>Resumo será implementado nas próximas fases.</p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

