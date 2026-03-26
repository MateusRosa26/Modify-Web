import React from 'react';
import type { CheckoutStep } from '@hooks/checkout';
import s from './CheckoutStepIndicator.module.css';

interface CheckoutStepIndicatorProps {
  currentStep: CheckoutStep;
  totalSteps: number;
}

const STEP_LABELS: Record<CheckoutStep, string> = {
  1: 'Revisão e Informações',
  2: 'Pagamento',
};

export const CheckoutStepIndicator: React.FC<CheckoutStepIndicatorProps> = ({
  currentStep,
  totalSteps,
}) => {
  const steps: CheckoutStep[] = Array.from({ length: totalSteps }, (_, i) => (i + 1) as CheckoutStep);

  return (
    <div className={s['checkout-step-indicator']}>
      <div className={s['step-indicator-container']}>
        {steps.map((step, index) => {
          const isActive = step === currentStep;
          const isCompleted = step < currentStep;
          const isLast = index === steps.length - 1;

          return (
            <React.Fragment key={step}>
              <div className={s['step-item']}>
                <div
                  className={`${s['step-circle']} ${isActive ? s.active : ''} ${isCompleted ? s.completed : ''}`}
                >
                  {isCompleted ? (
                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                      <polyline points="20 6 9 17 4 12"></polyline>
                    </svg>
                  ) : (
                    <span>{step}</span>
                  )}
                </div>
                <div className={`${s['step-label']} ${isActive ? s.active : ''}`}>
                  {STEP_LABELS[step]}
                </div>
              </div>
              {!isLast && (
                <div className={`${s['step-connector']} ${isCompleted ? s.completed : ''}`} />
              )}
            </React.Fragment>
          );
        })}
      </div>
    </div>
  );
};

