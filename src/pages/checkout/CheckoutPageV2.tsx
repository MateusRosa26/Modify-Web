// src/pages/checkout/CheckoutPageV2.tsx
// Checkout Transparente — single-page accordion layout
import React, { useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { useAuth } from '@hooks/auth';
import { useCart } from '@contexts/CartContext';
import { CheckoutProvider, useCheckoutContext } from '@contexts/CheckoutContext';
import { useCheckoutAccordion } from '@hooks/checkout/useCheckoutAccordion';
import { usePageSEO } from '@hooks/seo';
import { PageHelmet } from '@components/seo';
import { useAnalyticsUnified } from '@hooks/analytics/use-analytics-unified';
import { supabase } from '@lib/supabase';
import { CheckoutAccordionSection } from '@components/checkout/CheckoutAccordionSection';
import { CheckoutSummaryPanel } from '@components/checkout/CheckoutSummaryPanel';
import { CheckoutAddressSection } from '@components/checkout/CheckoutAddressSection';
import { CheckoutShippingSection } from '@components/checkout/CheckoutShippingSection';
import { formatShippingSummary } from '@components/checkout/CheckoutDeliveryDate';
import { MobileStickyTotal } from '@components/checkout/MobileStickyTotal';
import { CheckoutPaymentStepV2 } from '@components/checkout/CheckoutPaymentStepV2';
import { AlertModal } from '@components/common/AlertModal';
import { ROUTES } from '@constants/routes';
import s from './CheckoutPage.module.css';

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
  const { trackEvent } = useAnalyticsUnified();
  const hasTrackedStart = useRef(false);

  const { state: checkoutState, setAddress: ctxSetAddress, setShipping: ctxSetShipping } = useCheckoutContext();
  const {
    completeSection,
    reopenSection,
    getSectionState,
    getSummary,
  } = useCheckoutAccordion();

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

  const { data: checkoutSellerId = null } = useQuery({
    queryKey: ['checkout-seller-id', checkoutItems[0]?.productId],
    queryFn: async () => {
      const { data } = await supabase
        .from('products')
        .select('seller_id')
        .eq('id', checkoutItems[0].productId)
        .single();
      return data?.seller_id ?? null;
    },
    staleTime: Infinity,
    enabled: checkoutItems.length > 0,
  });

  const seoData = usePageSEO({
    title: 'Finalizar Compra',
    description: 'Finalize sua compra no Modify.',
    noIndex: true,
  });

  // Auth redirect
  useEffect(() => {
    if (!authLoading && !user) {
      navigate(ROUTES.LOGIN, { state: { from: ROUTES.CHECKOUT }, replace: true });
    }
  }, [user, authLoading, navigate]);

  // Empty cart / multi-seller redirect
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

  // Analytics: checkout_start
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
            // product.seller_id já é seller_profiles.id (FK direta)
            sellerId = product.seller_id;
          }
          trackEvent({ event_type: 'checkout_start', seller_id: sellerId || undefined,
            event_data: { cart_value: totalPrice, items_count: totalItems } });
          hasTrackedStart.current = true;
        } catch { /* ignora */ }
      };
      track();
    }
  }, [authLoading, user, checkoutItems, totalPrice, totalItems, trackEvent]);

  // Handle address selection — update context AND complete accordion section
  const handleAddressSelect = async (addressId: string) => {
    ctxSetAddress(addressId);
    // Fetch address details for the summary line
    const { data } = await supabase
      .from('addresses')
      .select('street_address, address_line_2, city, state, postal_code')
      .eq('id', addressId)
      .single();
    if (data) {
      const parts = [data.street_address];
      if (data.address_line_2) parts[0] += ` - ${data.address_line_2}`;
      parts.push(`${data.city}/${data.state}`);
      parts.push(data.postal_code);
      setTimeout(() => completeSection('address', parts.join(' · ')), 300);
    }
  };

  // Handle shipping selection — update context AND complete accordion section
  const handleShippingSelect = (shippingId: string, cost: number, name?: string, estimatedDays?: number) => {
    ctxSetShipping(shippingId, cost, name, estimatedDays);
    const summary = formatShippingSummary(name ?? null, estimatedDays, cost);
    setTimeout(() => completeSection('shipping', summary), 300);
  };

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
        onSecondaryAction={() => navigate(ROUTES.SIGNUP)}
      />
    );
  }

  if (checkoutItems.length === 0) return null;

  return (
    <div className={s['checkout-page']}>
      <PageHelmet seoData={seoData} />
      <div className={s['checkout-container']}>
        {/* Header */}
        <div className={s['checkout-header']}>
          <button className={s['btn-cancel-checkout']} onClick={() => { setCheckoutScope(null); navigate(ROUTES.HOME); }}>
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <line x1="18" y1="6" x2="6" y2="18" /><line x1="6" y1="6" x2="18" y2="18" />
            </svg>
            Cancelar
          </button>
          <h1 className={s['checkout-title']}>Finalizar Compra</h1>
        </div>

        {/* Mobile summary - collapsible */}
        <div className={s['checkout-mobile-summary']}>
          <CheckoutSummaryPanel mode="collapsible" />
        </div>

        {/* Grid: main + sidebar */}
        <div className={s['checkout-content']}>
          <div className={s['checkout-main']}>
            <CheckoutAccordionSection
              number={1}
              title="Endereco de entrega"
              state={getSectionState('address')}
              summary={getSummary('address')}
              onReopen={() => reopenSection('address')}
            >
              <CheckoutAddressSection
                selectedAddressId={checkoutState.selectedAddressId}
                onAddressSelect={handleAddressSelect}
              />
            </CheckoutAccordionSection>

            <CheckoutAccordionSection
              number={2}
              title="Opcoes de frete"
              state={getSectionState('shipping')}
              summary={getSummary('shipping')}
              onReopen={() => reopenSection('shipping')}
            >
              <CheckoutShippingSection
                selectedAddressId={checkoutState.selectedAddressId}
                selectedShippingId={checkoutState.selectedShippingId}
                sellerId={checkoutSellerId}
                subtotal={totalPrice}
                onShippingSelect={handleShippingSelect}
              />
            </CheckoutAccordionSection>

            <CheckoutAccordionSection
              number={3}
              title="Pagamento"
              state={getSectionState('payment')}
              summary={null}
              onReopen={() => {}}
            >
              <CheckoutPaymentStepV2 />
            </CheckoutAccordionSection>
          </div>

          {/* Desktop sidebar */}
          <div className={s['checkout-sidebar']}>
            <CheckoutSummaryPanel mode="sidebar" />
          </div>
        </div>
      </div>
      <MobileStickyTotal />
    </div>
  );
};

export const CheckoutPageV2: React.FC = () => (
  <CheckoutProvider>
    <CheckoutPageV2Content />
  </CheckoutProvider>
);
