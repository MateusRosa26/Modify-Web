import React, { useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '@hooks/auth';
import { useCart } from '@contexts/CartContext';
import { CheckoutProvider, useCheckoutContext } from '@contexts/CheckoutContext';
import { useCheckout } from '@hooks/checkout';
import { useAnalyticsUnified } from '@hooks/analytics/use-analytics-unified';
import { supabase } from '@lib/supabase';
import { CheckoutStepIndicator, CheckoutReviewStep, CheckoutOrderSummary } from '@components/checkout';
import { ROUTES } from '@constants/routes';
import './CheckoutPage.css';

const CheckoutPageContent: React.FC = () => {
  const { user, loading: authLoading } = useAuth();
  const { cartItems, totalPrice, totalItems } = useCart();
  const navigate = useNavigate();
  const { currentStep, totalSteps, nextStep, previousStep } = useCheckout();
  const { trackEvent } = useAnalyticsUnified();
  const hasTrackedStart = useRef(false);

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

  // Trackear checkout_start quando página é carregada
  useEffect(() => {
    if (!authLoading && user && cartItems.length > 0 && !hasTrackedStart.current) {
      const trackCheckoutStart = async () => {
        try {
          // Buscar seller_id do primeiro item do carrinho
          let sellerId: string | null = null;
          if (cartItems.length > 0) {
            try {
              const firstItem = cartItems[0];
              const { data: product, error } = await supabase
                .from('products')
                .select('seller_id')
                .eq('id', firstItem.productId)
                .single();

              if (!error && product?.seller_id) {
                const { data: sellerProfile, error: sellerError } = await supabase
                  .from('seller_profiles')
                  .select('user_id')
                  .eq('id', product.seller_id)
                  .single();

                if (!sellerError && sellerProfile) {
                  sellerId = sellerProfile.user_id;
                }
              }
            } catch (error) {
              console.warn('⚠️ Erro ao buscar seller_id para checkout_start:', error);
            }
          }

          trackEvent({
            event_type: 'checkout_start',
            seller_id: sellerId || undefined,
            event_data: {
              cart_value: totalPrice,
              items_count: totalItems
            }
          });
          hasTrackedStart.current = true;
          console.log('✅ [CheckoutPage] checkout_start trackeado');
        } catch (error) {
          console.error('❌ Erro ao trackear checkout_start:', error);
        }
      };

      trackCheckoutStart();
    }
  }, [authLoading, user, cartItems, totalPrice, totalItems, trackEvent]);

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
                {/* 
                  TODO: Quando implementar o pagamento, adicionar tracking de 'sale':
                  
                  Quando o pagamento for confirmado (webhook ou callback):
                  1. Criar pedido no banco (orders)
                  2. Para cada item do pedido, trackear evento 'sale':
                     
                     const { trackSale } = useAnalyticsUnified();
                     
                     for (const item of orderItems) {
                       await trackSale(
                         orderId,           // ID do pedido criado
                         item.total,        // Total do item (price * quantity)
                         sellerId,          // user_id do seller
                         {
                           product_id: item.productId,
                           quantity: item.quantity,
                           user_id: userId
                         }
                       );
                     }
                  
                  Ver: docs/RELATORIO_ALINHAMENTO_ANALYTICS.md
                */}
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

