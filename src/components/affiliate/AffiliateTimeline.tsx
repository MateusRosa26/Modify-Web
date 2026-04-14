import React from 'react';
import { FiCheck, FiX } from 'react-icons/fi';
import s from './AffiliateTimeline.module.css';

interface AffiliateTimelineProps {
  currentStep: 1 | 2 | 3 | 4;
  status?: 'active' | 'error';
}

const steps = [
  { number: 1, label: 'Cadastro' },
  { number: 2, label: 'Análise' },
  { number: 3, label: 'Aprovação' },
  { number: 4, label: 'Ativo' },
];

export const AffiliateTimeline: React.FC<AffiliateTimelineProps> = ({ currentStep, status = 'active' }) => {
  const getStepState = (stepNumber: number): 'complete' | 'active' | 'error' | 'future' => {
    if (stepNumber < currentStep) return 'complete';
    if (stepNumber === currentStep) {
      return status === 'error' ? 'error' : 'active';
    }
    return 'future';
  };

  const getLineState = (afterStep: number): 'complete' | 'future' => {
    return afterStep < currentStep ? 'complete' : 'future';
  };

  return (
    <div className={s.timeline}>
      {steps.map((step, i) => (
        <React.Fragment key={step.number}>
          <div className={s.step}>
            <div className={`${s.circle} ${s[`circle--${getStepState(step.number)}`]}`}>
              {getStepState(step.number) === 'complete' ? (
                <FiCheck size={16} />
              ) : getStepState(step.number) === 'error' ? (
                <FiX size={16} />
              ) : (
                step.number
              )}
            </div>
            <span className={`${s.label} ${s[`label--${getStepState(step.number)}`]}`}>
              {step.label}
            </span>
          </div>
          {i < steps.length - 1 && (
            <div className={`${s.line} ${s[`line--${getLineState(step.number)}`]}`} />
          )}
        </React.Fragment>
      ))}
    </div>
  );
};
