import React from 'react';
import { CheckoutOrderReview } from './CheckoutOrderReview';
import { CheckoutAddressSection } from './CheckoutAddressSection';
import { CheckoutShippingSection } from './CheckoutShippingSection';
import { CheckoutCouponSection } from './CheckoutCouponSection';
import { useCheckoutContext } from '@contexts/CheckoutContext';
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

