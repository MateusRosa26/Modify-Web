import React from 'react';
import type { CheckoutStep } from '@hooks/checkout';
import './CheckoutStepIndicator.css';

interface CheckoutStepIndicatorProps {
  currentStep: CheckoutStep;
  totalSteps: number;
}

const STEP_LABELS: Record<CheckoutStep, string> = {
  1: 'Revisão do Pedido',
  2: 'Endereço de Entrega',
  3: 'Cálculo de Frete',
  4: 'Cupom de Desconto',
  5: 'Revisão Final',
  6: 'Pagamento',
};

export const CheckoutStepIndicator: React.FC<CheckoutStepIndicatorProps> = ({
  currentStep,
  totalSteps,
}) => {
  const steps: CheckoutStep[] = Array.from({ length: totalSteps }, (_, i) => (i + 1) as CheckoutStep);

  return (
    <div className="checkout-step-indicator">
      <div className="step-indicator-container">
        {steps.map((step, index) => {
          const isActive = step === currentStep;
          const isCompleted = step < currentStep;
          const isLast = index === steps.length - 1;

          return (
            <React.Fragment key={step}>
              <div className="step-item">
                <div
                  className={`step-circle ${isActive ? 'active' : ''} ${isCompleted ? 'completed' : ''}`}
                >
                  {isCompleted ? (
                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                      <polyline points="20 6 9 17 4 12"></polyline>
                    </svg>
                  ) : (
                    <span>{step}</span>
                  )}
                </div>
                <div className={`step-label ${isActive ? 'active' : ''}`}>
                  {STEP_LABELS[step]}
                </div>
              </div>
              {!isLast && (
                <div className={`step-connector ${isCompleted ? 'completed' : ''}`} />
              )}
            </React.Fragment>
          );
        })}
      </div>
    </div>
  );
};

