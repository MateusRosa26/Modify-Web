import React, { useEffect, useRef } from 'react';
import { CheckoutOrderReview } from './CheckoutOrderReview';
import { CheckoutAddressSection } from './CheckoutAddressSection';
import { CheckoutShippingSection } from './CheckoutShippingSection';
import { CheckoutCouponSection } from './CheckoutCouponSection';
import { useCheckoutContext } from '@contexts/CheckoutContext';
import { useCart } from '@contexts/CartContext';
import { useAnalyticsUnified } from '@hooks/analytics/use-analytics-unified';
import { useCanTrackMetaPixel } from '@hooks/analytics/use-can-track-meta-pixel';
import { supabase } from '@lib/supabase';
import { trackMetaPixelEvent } from '@utils/meta-pixel';
import { useValidateCoupon } from '@hooks/checkout/useValidateCoupon';
import { CheckoutUpsellBanner } from '@components/recommendations/CheckoutUpsellBanner/CheckoutUpsellBanner';
import s from './CheckoutReviewStep.module.css';

interface CheckoutReviewStepProps {
  onContinue: () => void;
}

export const CheckoutReviewStep: React.FC<CheckoutReviewStepProps> = ({
  onContinue,
}) => {
  const {
    state,
    setAddress,
    setShipping,
    applyCoupon,
    removeCoupon,
    isStep1Valid,
  } = useCheckoutContext();
  const { validateCoupon } = useValidateCoupon();
  const { checkoutItems: cartItems, checkoutTotalPrice: totalPrice, checkoutTotalItems: totalItems } = useCart();
  const { trackOrderReview } = useAnalyticsUnified();
  const canTrackMetaPixel = useCanTrackMetaPixel();
  const hasTrackedReview = useRef(false);
  const hasTrackedInitiateCheckout = useRef(false);

  // Trackear order_review e Meta InitiateCheckout quando componente é montado (usuário vê a revisão)
  useEffect(() => {
    if (cartItems.length === 0) return;

    const total = totalPrice + state.shippingCost - state.discountAmount;
    if (!hasTrackedInitiateCheckout.current) {
      trackMetaPixelEvent(canTrackMetaPixel, 'InitiateCheckout', {
        value: total,
        currency: 'BRL',
        num_items: totalItems,
      });
      hasTrackedInitiateCheckout.current = true;
    }

    if (!hasTrackedReview.current) {
      const trackReview = async () => {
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
              console.warn('⚠️ Erro ao buscar seller_id para order_review:', error);
            }
          }

          // Preparar dados do pedido para tracking
          const orderData = {
            items: cartItems.map(item => ({
              product_id: item.productId,
              name: item.name,
              quantity: item.quantity,
              price: item.price,
              color: item.color.name,
              size: item.size
            })),
            subtotal: totalPrice,
            shipping_cost: state.shippingCost,
            discount_amount: state.discountAmount,
            total: totalPrice + state.shippingCost - state.discountAmount,
            address_id: state.selectedAddressId,
            shipping_id: state.selectedShippingId,
            coupon_code: state.couponCode,
            items_count: totalItems
          };

          if (sellerId) {
            await trackOrderReview(orderData, sellerId);
            hasTrackedReview.current = true;
            console.log('✅ [CheckoutReviewStep] order_review trackeado');
          }
        } catch (error) {
          console.error('❌ Erro ao trackear order_review:', error);
        }
      };

      trackReview();
    }
  }, [cartItems, totalPrice, totalItems, state, trackOrderReview, canTrackMetaPixel]);

  const handleCouponApply = async (code: string): Promise<void> => {
    // Valida o cupom no banco e calcula desconto apenas sobre o subtotal de produtos
    const result = await validateCoupon(code, cartItems);
    applyCoupon(code, result.discountAmount, result.subsidyType, {
      source: result.source,
      discountType: result.discountType,
      campaignId: result.campaignId,
      couponCodeId: result.couponCodeId,
    });
  };

  const canContinue = isStep1Valid();

  return (
    <div className={s['checkout-review-step']}>
      <CheckoutOrderReview />

      {/* Aproveite o Frete — mostra produtos da mesma loja antes do endereço */}
      <CheckoutUpsellBanner cartItems={cartItems} />

      <CheckoutAddressSection
        selectedAddressId={state.selectedAddressId}
        onAddressSelect={setAddress}
      />

      <CheckoutShippingSection
        selectedAddressId={state.selectedAddressId}
        selectedShippingId={state.selectedShippingId}
        subtotal={totalPrice}
        onShippingSelect={setShipping}
      />

      <CheckoutCouponSection
        appliedCoupon={state.couponCode}
        discountAmount={state.discountAmount}
        onCouponApply={handleCouponApply}
        onCouponRemove={removeCoupon}
      />

      <div className={s['step-actions']}>
        <button
          className={s['btn-continue']}
          onClick={onContinue}
          disabled={!canContinue}
        >
          Continuar para Pagamento
        </button>
        {!canContinue && (
          <p className="validation-message">
            Por favor, selecione um endereço e uma opção de frete para continuar.
          </p>
        )}
      </div>
    </div>
  );
};

