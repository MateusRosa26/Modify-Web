import { useState, useCallback } from 'react';

export type CheckoutStep = 1 | 2 | 3 | 4 | 5 | 6;

export interface CheckoutState {
  currentStep: CheckoutStep;
  canGoNext: boolean;
  canGoPrevious: boolean;
}

const TOTAL_STEPS: CheckoutStep = 6;

export const useCheckout = () => {
  const [currentStep, setCurrentStep] = useState<CheckoutStep>(1);

  const canGoNext = currentStep < TOTAL_STEPS;
  const canGoPrevious = currentStep > 1;

  const nextStep = useCallback(() => {
    if (canGoNext) {
      setCurrentStep((prev) => (prev + 1) as CheckoutStep);
    }
  }, [canGoNext]);

  const previousStep = useCallback(() => {
    if (canGoPrevious) {
      setCurrentStep((prev) => (prev - 1) as CheckoutStep);
    }
  }, [canGoPrevious]);

  const goToStep = useCallback((step: CheckoutStep) => {
    if (step >= 1 && step <= TOTAL_STEPS) {
      setCurrentStep(step);
    }
  }, []);

  const reset = useCallback(() => {
    setCurrentStep(1);
  }, []);

  return {
    currentStep,
    totalSteps: TOTAL_STEPS,
    canGoNext,
    canGoPrevious,
    nextStep,
    previousStep,
    goToStep,
    reset,
  };
};

