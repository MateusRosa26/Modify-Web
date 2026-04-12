// src/components/checkout/InstallmentSelector.tsx
import React from 'react';
import type { InstallmentOption } from '@hooks/checkout/useTransparentPayment';

interface InstallmentSelectorProps {
  options: InstallmentOption[];
  selected: number;
  onChange: (installments: number) => void;
  loading: boolean;
  disabled?: boolean;
}

export const InstallmentSelector: React.FC<InstallmentSelectorProps> = ({
  options, selected, onChange, loading, disabled,
}) => {
  if (loading) {
    return (
      <div className="ct-form-group">
        <label>Parcelas</label>
        <div className="ct-installments-loading">Calculando parcelas...</div>
      </div>
    );
  }
  if (options.length === 0) return null;

  return (
    <div className="ct-form-group">
      <label htmlFor="ct-installments">Parcelas</label>
      <select
        id="ct-installments"
        className="ct-input ct-select"
        value={selected}
        onChange={e => onChange(Number(e.target.value))}
        disabled={disabled}
      >
        {options.map(opt => (
          <option key={opt.installments} value={opt.installments}>
            {opt.installments}x de R$ {opt.installmentAmount.toFixed(2).replace('.', ',')}
            {opt.interestFree ? ' sem juros' : ` (total R$ ${opt.totalAmount.toFixed(2).replace('.', ',')})`}
          </option>
        ))}
      </select>
    </div>
  );
};
