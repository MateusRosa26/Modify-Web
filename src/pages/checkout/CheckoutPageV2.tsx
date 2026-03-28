// src/pages/checkout/CheckoutPageV2.tsx
// Checkout Transparente — paralelo ao CheckoutPage (Checkout Pro)
// Substituir CheckoutPage por CheckoutPageV2 nas routes quando aprovado.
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
import { CheckoutStepIndicator, CheckoutReviewStep, CheckoutOrderSummary } from '@components/checkout';
import { CheckoutPaymentStepV2 } from '@components/checkout/CheckoutPaymentStepV2';
import { AlertModal } from '@components/common/AlertModal';
import { ROUTES } from '@constants/routes';
import s from './CheckoutPage.module.css'; // reutiliza estilos do checkout pro

function getSellerGroupsCount(cartItems: { sellerName: string }[]): number {
  const names = new Set(cartItems.map((i) => i.sellerName || 'Loja'));
  return names.size;
}

const CheckoutPageV2Content: React.FC = () => {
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

  useEffect(() => {
    if (!authLoading && !user) {
      navigate(ROUTES.USER_LOGIN, { state: { from: ROUTES.CHECKOUT }, replace: true });
    }
  }, [user, authLoading, navigate]);

  useEffect(() => {
    if (authLoading) return;
    if (cartItems.length === 0) {
      navigate(ROUTES.HOME, { replace: true });
      return;
    }
    const sellerCount = getSellerGroupsCount(cartItems);
    if (sellerCount > 1 && checkoutItems.length === cartItems.length) {
      navigate(ROUTES.HOME, { replace: true });
    }
  }, [authLoading, cartItems, checkoutItems.length, navigate]);

  useEffect(() => {
    if (!authLoading && user && checkoutItems.length > 0 && !hasTrackedStart.current) {
      const track = async () => {
        try {
          let sellerId: string | null = null;
          const firstItem = checkoutItems[0];
          const { data: product } = await supabase
            .from('products')
            .select('seller_id')
            .eq('id', firstItem.productId)
            .single();
          if (product?.seller_id) {
            const { data: sp } = await supabase
              .from('seller_profiles')
              .select('user_id')
              .eq('id', product.seller_id)
              .single();
            sellerId = sp?.user_id ?? null;
          }
          trackEvent({ event_type: 'checkout_start', seller_id: sellerId || undefined,
            event_data: { cart_value: totalPrice, items_count: totalItems } });
          hasTrackedStart.current = true;
        } catch { /* ignora */ }
      };
      track();
    }
  }, [authLoading, user, checkoutItems, totalPrice, totalItems, trackEvent]);

  if (authLoading) return <div className={s['checkout-loading']}><p>Carregando...</p></div>;
  if (!user) return null;

  if (isSeller) {
    return (
      <AlertModal
        isOpen={true} type="warning"
        title="Conta de vendedor"
        message="Vendedores não podem realizar compras na Modify."
        onClose={() => navigate(ROUTES.HOME, { replace: true })}
        buttonText="Voltar"
        onAction={() => navigate(ROUTES.HOME, { replace: true })}
        secondaryButtonText="Criar conta de comprador"
        onSecondaryAction={() => navigate(ROUTES.USER_SIGNUP)}
      />
    );
  }

  if (checkoutItems.length === 0) return null;

  return (
    <div className={s['checkout-page']}>
      <PageHelmet seoData={seoData} />
      <div className={s['checkout-container']}>
        <div className={s['checkout-header']}>
          <button className={s['btn-cancel-checkout']} onClick={() => { setCheckoutScope(null); navigate(ROUTES.HOME); }}>
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <line x1="18" y1="6" x2="6" y2="18" /><line x1="6" y1="6" x2="18" y2="18" />
            </svg>
            Cancelar
          </button>
          <h1 className={s['checkout-title']}>Finalizar Compra</h1>
        </div>

        <CheckoutStepIndicator currentStep={currentStep} totalSteps={totalSteps} />

        <div className={s['checkout-content']}>
          <div className={s['checkout-main']}>
            {currentStep === 1 && <CheckoutReviewStep onContinue={nextStep} />}
            {currentStep === 2 && <CheckoutPaymentStepV2 />}
          </div>
          <div className={s['checkout-sidebar']}>
            <CheckoutOrderSummary />
          </div>
        </div>
      </div>
    </div>
  );
};

export const CheckoutPageV2: React.FC = () => (
  <CheckoutProvider>
    <CheckoutPageV2Content />
  </CheckoutProvider>
);
