import React, { useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { useAuth } from '@hooks/auth';
import { useCart } from '@contexts/CartContext';
import { CheckoutProvider } from '@contexts/CheckoutContext';
import { useCheckout } from '@hooks/checkout';
import { usePageSEO } from '@hooks/seo';
import { PageHelmet } from '@components/seo';
import { useAnalyticsUnified } from '@hooks/analytics/use-analytics-unified';
import { supabase } from '@lib/supabase';
import { CheckoutStepIndicator, CheckoutReviewStep, CheckoutOrderSummary, CheckoutPaymentStep } from '@components/checkout';
import { AlertModal } from '@components/common/AlertModal';
import { ROUTES } from '@constants/routes';
import s from './CheckoutPage.module.css';

function getSellerGroupsCount(cartItems: { sellerName: string }[]): number {
  const names = new Set(cartItems.map((i) => i.sellerName || 'Loja'));
  return names.size;
}

const CheckoutPageContent: React.FC = () => {
  const { user, loading: authLoading } = useAuth();
  const {
    cartItems,
    checkoutItems,
    checkoutTotalPrice: totalPrice,
    checkoutTotalItems: totalItems,
    setCheckoutScope,
  } = useCart();
  const navigate = useNavigate();
  const { currentStep, totalSteps, nextStep } = useCheckout();
  const { trackEvent } = useAnalyticsUnified();
  const hasTrackedStart = useRef(false);

  // Verificar se o usuário logado é vendedor
  const { data: isSeller = false } = useQuery({
    queryKey: ['is-seller-account', user?.id],
    queryFn: async () => {
      if (!user) return false;
      const { data } = await supabase
        .from('seller_profiles')
        .select('id')
        .eq('user_id', user.id)
        .maybeSingle();
      return !!data;
    },
    staleTime: Infinity,
    enabled: !!user,
  });

  const seoData = usePageSEO({
    title: 'Finalizar Compra',
    description: 'Finalize sua compra no Modify.',
    noIndex: true,
  });

  // Redirecionar se não estiver autenticado
  useEffect(() => {
    if (!authLoading && !user) {
      navigate(ROUTES.USER_LOGIN, {
        state: { from: '/checkout' },
        replace: true
      });
    }
  }, [user, authLoading, navigate]);

  // Carrinho vazio ou múltiplas lojas sem escopo: redirecionar
  useEffect(() => {
    if (authLoading) return;
    if (cartItems.length === 0) {
      navigate(ROUTES.HOME, { replace: true });
      return;
    }
    const sellerCount = getSellerGroupsCount(cartItems);
    if (sellerCount > 1 && checkoutItems.length === cartItems.length) {
      navigate(ROUTES.HOME, { replace: true, state: { message: 'Escolha no carrinho de qual loja deseja finalizar a compra.' } });
    }
  }, [authLoading, cartItems, checkoutItems.length, navigate]);

  // Trackear checkout_start quando página é carregada (com itens do checkout)
  useEffect(() => {
    if (!authLoading && user && checkoutItems.length > 0 && !hasTrackedStart.current) {
      const trackCheckoutStart = async () => {
        try {
          let sellerId: string | null = null;
          const firstItem = checkoutItems[0];
          try {
            const { data: product, error } = await supabase
              .from('products')
              .select('seller_id')
              .eq('id', firstItem.productId)
              .maybeSingle();

            if (!error && product?.seller_id) {
              const { data: sellerProfile, error: sellerError } = await supabase
                .from('seller_profiles')
                .select('user_id')
                .eq('id', product.seller_id)
                .maybeSingle();

              if (!sellerError && sellerProfile) {
                sellerId = sellerProfile.user_id;
              }
            }
          } catch (error) {
            console.warn('⚠️ Erro ao buscar seller_id para checkout_start:', error);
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
  }, [authLoading, user, checkoutItems, totalPrice, totalItems, trackEvent]);

  if (authLoading) {
    return (
      <div className={s['checkout-loading']}>
        <p>Carregando...</p>
      </div>
    );
  }

  if (!user) {
    return null; // Será redirecionado pelo useEffect
  }

  if (isSeller) {
    return (
      <AlertModal
        isOpen={true}
        type="warning"
        title="Conta de vendedor"
        message="Vendedores não podem realizar compras na Modify. Para comprar, crie uma conta de comprador separada com outro e-mail."
        onClose={() => navigate(ROUTES.HOME, { replace: true })}
        buttonText="Criar conta de comprador"
        onAction={() => navigate(ROUTES.USER_SIGNUP)}
        secondaryButtonText="Voltar"
        onSecondaryAction={() => navigate(ROUTES.HOME, { replace: true })}
      />
    );
  }

  if (checkoutItems.length === 0) {
    return null; // Será redirecionado pelo useEffect
  }

  const handleCancel = () => {
    setCheckoutScope(null);
    navigate(ROUTES.HOME);
  };

  return (
    <div className={s['checkout-page']}>
      <PageHelmet seoData={seoData} />
      <div className={s['checkout-container']}>
        <div className={s['checkout-header']}>
          <button
            className={s['btn-cancel-checkout']}
            onClick={handleCancel}
            aria-label="Cancelar compra e voltar"
          >
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <line x1="18" y1="6" x2="6" y2="18"></line>
              <line x1="6" y1="6" x2="18" y2="18"></line>
            </svg>
            Cancelar
          </button>
          <h1 className={s['checkout-title']}>Finalizar Compra</h1>
        </div>

        <CheckoutStepIndicator
          currentStep={currentStep}
          totalSteps={totalSteps}
        />

        <div className={s['checkout-content']}>
          <div className={s['checkout-main']}>
            {currentStep === 1 && (
              <CheckoutReviewStep onContinue={nextStep} />
            )}
            {currentStep === 2 && (
              <CheckoutPaymentStep />
            )}
          </div>

          <div className={s['checkout-sidebar']}>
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

