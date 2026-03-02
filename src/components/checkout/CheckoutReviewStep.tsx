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
import './CheckoutReviewStep.css';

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
  const { checkoutItems: cartItems, checkoutTotalPrice: totalPrice, checkoutTotalItems: totalItems } = useCart();
  const { trackOrderReview } = useAnalyticsUnified();
  const canTrackMetaPixel = useCanTrackMetaPixel();
  const hasTrackedReview = useRef(false);
  const hasTrackedInitiateCheckout = useRef(false);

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
  }, [cartItems.length, totalPrice, totalItems, state.shippingCost, state.discountAmount, canTrackMetaPixel]);

  // Trackear order_review quando componente é montado (usuário vê a revisão)
  useEffect(() => {
    if (cartItems.length > 0 && !hasTrackedReview.current) {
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
  }, [cartItems, totalPrice, totalItems, state, trackOrderReview]);

  const handleCouponApply = async (code: string): Promise<void> => {
    // TODO: Implementar validação real de cupom
    // Por enquanto, simulação
    const mockDiscount = 10.00; // R$ 10,00 de desconto
    applyCoupon(code, mockDiscount);
  };

  const canContinue = isStep1Valid();

  return (
    <div className="checkout-review-step">
      <CheckoutOrderReview />
      
      <CheckoutAddressSection
        selectedAddressId={state.selectedAddressId}
        onAddressSelect={setAddress}
      />

      <CheckoutShippingSection
        selectedAddressId={state.selectedAddressId}
        selectedShippingId={state.selectedShippingId}
        onShippingSelect={setShipping}
      />

      <CheckoutCouponSection
        appliedCoupon={state.couponCode}
        discountAmount={state.discountAmount}
        onCouponApply={handleCouponApply}
        onCouponRemove={removeCoupon}
      />

      <div className="step-actions">
        <button
          className="btn-continue"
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

