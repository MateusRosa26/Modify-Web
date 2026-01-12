import React, { useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '@hooks/auth';
import { useCart } from '@contexts/CartContext';
import { CheckoutProvider, useCheckoutContext } from '@contexts/CheckoutContext';
import { useCheckout } from '@hooks/checkout';
import { CheckoutStepIndicator, CheckoutReviewStep, CheckoutOrderSummary } from '@components/checkout';
import { ROUTES } from '@constants/routes';
import './CheckoutPage.css';

const CheckoutPageContent: React.FC = () => {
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

  const handleCancel = () => {
    navigate(ROUTES.HOME);
  };

  return (
    <div className="checkout-page">
      <div className="checkout-container">
        <div className="checkout-header">
          <button 
            className="btn-cancel-checkout"
            onClick={handleCancel}
            aria-label="Cancelar compra e voltar"
          >
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <line x1="18" y1="6" x2="6" y2="18"></line>
              <line x1="6" y1="6" x2="18" y2="18"></line>
            </svg>
            Cancelar
          </button>
          <h1 className="checkout-title">Finalizar Compra</h1>
        </div>
        
        <CheckoutStepIndicator 
          currentStep={currentStep} 
          totalSteps={totalSteps} 
        />

        <div className="checkout-content">
          <div className="checkout-main">
            {currentStep === 1 && (
              <CheckoutReviewStep onContinue={nextStep} />
            )}
            {currentStep === 2 && (
              <div className="checkout-step-content">
                <h2>Pagamento</h2>
                <p>Step 2 - Pagamento será implementado na próxima fase.</p>
                <div className="checkout-navigation">
                  <button 
                    className="btn-secondary" 
                    onClick={previousStep}
                  >
                    Voltar
                  </button>
                </div>
              </div>
            )}
          </div>

          <div className="checkout-sidebar">
            <CheckoutOrderSummary />
          </div>
        </div>
      </div>
    </div>
  );
};

export const CheckoutPage: React.FC = () => {
  return (
    <CheckoutProvider>
      <CheckoutPageContent />
    </CheckoutProvider>
  );
};

