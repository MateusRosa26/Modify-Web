// src/pages/checkout/CheckoutPageV2.tsx
// Checkout Transparente — single-page accordion layout
import React, { useEffect, useLayoutEffect, useMemo, useRef, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { useAuth } from '@hooks/auth';
import { useCart } from '@contexts/CartContext';
import { CheckoutProvider, useCheckoutContext } from '@contexts/CheckoutContext';
import { useCheckoutAccordion } from '@hooks/checkout/useCheckoutAccordion';
import type { AccordionSectionId } from '@hooks/checkout/useCheckoutAccordion';
import { useUserAddresses, type UserAddress } from '@hooks/user/use-user-addresses';
import { useShippingSelection } from '@hooks/shipping/useShippingSelection';
import { useFreeShippingRule } from '@hooks/checkout/useFreeShippingRule';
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

/** Build the summary string for a given address */
function buildSummary(addr: UserAddress): string {
  const parts = [addr.street_address];
  if (addr.address_line_2) parts[0] += ` - ${addr.address_line_2}`;
  parts.push(`${addr.city}/${addr.state}`);
  parts.push(addr.postal_code);
  return parts.join(' · ');
}

/** Determine default/single address for auto-select */
function resolveDefaultAddress(addresses: UserAddress[]): UserAddress | null {
  return addresses.find(a => a.is_default) || (addresses.length === 1 ? addresses[0] : null);
}

/* ------------------------------------------------------------------ */
/*  Outer shell — handles auth, loading, redirects                    */
/* ------------------------------------------------------------------ */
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
  const { addresses, isLoading: addressesLoading } = useUserAddresses();

  const { data: isSeller = false } = useQuery({
    queryKey: ['is-seller-account', user?.id],
    queryFn: async () => {
      if (!user) return false;
      const { data } = await supabase
        .from('users')
        .select('user_type')
        .eq('id', user.id)
        .maybeSingle();
      return data?.user_type === 'SELLER';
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

  // Loading gates — wait for auth + addresses before rendering the accordion
  if (authLoading || addressesLoading) return <div className={s['checkout-loading']}><p>Carregando...</p></div>;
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

  // Addresses are loaded — render the checkout accordion.
  // A separate component ensures useCheckoutAccordion's useState
  // initializer runs AFTER addresses are available.
  const cartSellerId = checkoutItems[0]?.sellerId || null;

  return (
    <CheckoutAccordionArea
      addresses={addresses}
      checkoutSellerId={checkoutSellerId}
      cartSellerId={cartSellerId}
      totalPrice={totalPrice}
      seoData={seoData}
      setCheckoutScope={setCheckoutScope}
    />
  );
};

/* ------------------------------------------------------------------ */
/*  Inner component — mounts only when addresses are ready            */
/*  This guarantees the accordion useState initializes correctly.      */
/* ------------------------------------------------------------------ */
interface AccordionAreaProps {
  addresses: UserAddress[];
  checkoutSellerId: string | null;
  cartSellerId: string | null;
  totalPrice: number;
  seoData: ReturnType<typeof usePageSEO>;
  setCheckoutScope: (ids: string[] | null) => void;
}

const CheckoutAccordionArea: React.FC<AccordionAreaProps> = ({
  addresses,
  checkoutSellerId,
  cartSellerId,
  totalPrice,
  seoData,
  setCheckoutScope,
}) => {
  const navigate = useNavigate();
  const { state: checkoutState, setAddress: ctxSetAddress, setShipping: ctxSetShipping } = useCheckoutContext();

  // ---- Pre-compute all data for instant accordion initialization ----
  const defaultAddr = useMemo(() => resolveDefaultAddress(addresses), [addresses]);
  const { getSelection } = useShippingSelection();
  const freeShippingRule = useFreeShippingRule();

  // Resolve saved shipping preference (only if address + rule are ready)
  const savedShipping = useMemo(() => {
    if (!defaultAddr || !cartSellerId || !freeShippingRule.isLoaded) return null;
    const saved = getSelection(cartSellerId);
    if (!saved) return null;
    const addressCep = defaultAddr.postal_code.replace(/\D/g, '');
    const savedCep = saved.cep.replace(/\D/g, '');
    if (addressCep !== savedCep) return null;
    return saved;
  }, [defaultAddr, cartSellerId, freeShippingRule.isLoaded, getSelection]);

  const isFreeShipping = freeShippingRule.enabled && totalPrice >= freeShippingRule.minAmount;

  // Determine initial section: skip completed steps
  const initialSection: AccordionSectionId = !defaultAddr ? 'address' : !savedShipping ? 'shipping' : 'payment';

  const initialCompleted = useMemo(() => {
    if (!defaultAddr) return undefined;
    const map = new Map<AccordionSectionId, string>();
    map.set('address', buildSummary(defaultAddr));
    if (savedShipping) {
      const fullName = savedShipping.company && savedShipping.name
        ? `${savedShipping.company} — ${savedShipping.name}`
        : (savedShipping.company || savedShipping.name);
      const cost = isFreeShipping ? 0 : savedShipping.cost;
      map.set('shipping', formatShippingSummary(fullName, savedShipping.estimatedDays, cost));
    }
    return map;
  }, [defaultAddr, savedShipping, isFreeShipping]);

  const {
    completeSection,
    reopenSection,
    getSectionState,
    getSummary,
  } = useCheckoutAccordion(initialSection, initialCompleted);

  // Set initial state in checkout context (before paint — useLayoutEffect)
  const hasSetInitialState = useRef(false);
  useLayoutEffect(() => {
    if (hasSetInitialState.current) return;
    if (!defaultAddr) return;
    if (checkoutState.selectedAddressId) return;
    hasSetInitialState.current = true;
    // setState inside ctxSetAddress is synchronous; async analytics runs in background.
    // ctxSetAddress resets shipping to null, but ctxSetShipping below overrides it
    // (React batches both setState calls).
    ctxSetAddress(defaultAddr.id);
    if (savedShipping) {
      const fullName = savedShipping.company && savedShipping.name
        ? `${savedShipping.company} — ${savedShipping.name}`
        : (savedShipping.company || savedShipping.name);
      const cost = isFreeShipping ? 0 : savedShipping.cost;
      ctxSetShipping(savedShipping.shippingId, cost, fullName, savedShipping.estimatedDays);
    }
  }, [defaultAddr, checkoutState.selectedAddressId, ctxSetAddress, savedShipping, ctxSetShipping, isFreeShipping]);

  // ---- Handlers ----
  const buildAddressSummary = useCallback((addressId: string): string | null => {
    const addr = addresses.find(a => a.id === addressId);
    if (!addr) return null;
    return buildSummary(addr);
  }, [addresses]);

  const handleAddressSelect = useCallback((addressId: string, immediate = false) => {
    ctxSetAddress(addressId);
    const summary = buildAddressSummary(addressId) || 'Endereço selecionado';
    if (immediate) {
      completeSection('address', summary);
    } else {
      setTimeout(() => completeSection('address', summary), 300);
    }
  }, [ctxSetAddress, completeSection, buildAddressSummary]);

  const handleShippingSelect = useCallback((shippingId: string, cost: number, name?: string, estimatedDays?: number, immediate?: boolean) => {
    ctxSetShipping(shippingId, cost, name, estimatedDays);
    const summary = formatShippingSummary(name ?? null, estimatedDays, cost);
    if (immediate) {
      completeSection('shipping', summary);
    } else {
      setTimeout(() => completeSection('shipping', summary), 300);
    }
  }, [ctxSetShipping, completeSection]);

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
                couponDiscountType={checkoutState.couponDiscountType}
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
