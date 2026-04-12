import React, { useState } from 'react';
import { useDiscounts } from '../../../hooks/discounts/useDiscounts';

interface DiscountFormProps {
  productIds: string[];
  onSuccess?: () => void;
  onCancel?: () => void;
  isOpen: boolean;
}

export const DiscountForm: React.FC<DiscountFormProps> = ({
  productIds,
  onSuccess,
  onCancel,
  isOpen
}) => {
  const [discountType, setDiscountType] = useState<'percentage' | 'fixed_amount'>('percentage');
  const [discountValue, setDiscountValue] = useState('');
  const [validUntil, setValidUntil] = useState('');
  const [errors, setErrors] = useState<Record<string, string>>({});

  const {
    applyDiscount,
    isApplyingDiscount
  } = useDiscounts();

  const validateForm = () => {
    const newErrors: Record<string, string> = {};

    if (!discountValue) {
      newErrors.discountValue = 'Valor do desconto é obrigatório';
    } else {
      const value = parseFloat(discountValue);
      if (isNaN(value) || value <= 0) {
        newErrors.discountValue = 'Valor deve ser um número positivo';
      } else if (discountType === 'percentage' && value > 90) {
        newErrors.discountValue = 'Desconto máximo é 90%';
      }
    }

    if (validUntil) {
      const selectedDate = new Date(validUntil);
      const today = new Date();
      today.setHours(0, 0, 0, 0);
      
      if (selectedDate <= today) {
        newErrors.validUntil = 'Data deve ser futura';
      } else {
        const oneYearFromNow = new Date();
        oneYearFromNow.setFullYear(oneYearFromNow.getFullYear() + 1);
        
        if (selectedDate > oneYearFromNow) {
          newErrors.validUntil = 'Data máxima é 1 ano a partir de hoje';
        }
      }
    }

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    
    if (!validateForm()) return;

    try {
      await applyDiscount({
        type: discountType,
        value: parseFloat(discountValue),
        validUntil: validUntil || undefined,
        products: productIds
      });

      // Reset form
      setDiscountValue('');
      setValidUntil('');
      setErrors({});
      
      onSuccess?.();
    } catch (error) {
      console.error('Erro ao aplicar desconto:', error);
      setErrors({ submit: 'Erro ao aplicar desconto. Tente novamente.' });
    }
  };

  const handleCancel = () => {
    setDiscountValue('');
    setValidUntil('');
    setErrors({});
    onCancel?.();
  };

  if (!isOpen) return null;

  return (
    <div className="modal-overlay" onMouseDown={(e) => { if (e.target === e.currentTarget) handleCancel(); }}>
      <div className="modal-content" onMouseDown={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <h3>Aplicar Desconto</h3>
          <button className="modal-close" onClick={handleCancel}>×</button>
        </div>

        <div className="modal-body">
          <p className="discount-info">
            Aplicar desconto a <strong>{productIds.length}</strong> produto(s) selecionado(s)
          </p>

          <form onSubmit={handleSubmit}>
            <div className="form-group">
              <label>Tipo de Desconto:</label>
              <div className="radio-group">
                <label>
                  <input
                    type="radio"
                    value="percentage"
                    checked={discountType === 'percentage'}
                    onChange={(e) => setDiscountType(e.target.value as any)}
                  />
                  Porcentagem (%)
                </label>
                <label>
                  <input
                    type="radio"
                    value="fixed_amount"
                    checked={discountType === 'fixed_amount'}
                    onChange={(e) => setDiscountType(e.target.value as any)}
                  />
                  Valor Fixo (R$)
                </label>
              </div>
            </div>

            <div className="form-group">
              <label>
                {discountType === 'percentage' ? 'Porcentagem' : 'Valor'}:
              </label>
              <input
                type="number"
                value={discountValue}
                onChange={(e) => setDiscountValue(e.target.value)}
                placeholder={discountType === 'percentage' ? 'Ex: 20' : 'Ex: 50'}
                min="0"
                max={discountType === 'percentage' ? '90' : undefined}
                step={discountType === 'percentage' ? '1' : '0.01'}
                className={errors.discountValue ? 'error' : ''}
              />
              {errors.discountValue && (
                <span className="error-message">{errors.discountValue}</span>
              )}
            </div>

            <div className="form-group">
              <label>Válido até (opcional):</label>
              <input
                type="date"
                value={validUntil}
                onChange={(e) => setValidUntil(e.target.value)}
                min={new Date().toISOString().split('T')[0]}
                className={errors.validUntil ? 'error' : ''}
              />
              {errors.validUntil && (
                <span className="error-message">{errors.validUntil}</span>
              )}
              <small className="form-help">
                Deixe em branco para desconto permanente
              </small>
            </div>

            {errors.submit && (
              <div className="error-banner">
                {errors.submit}
              </div>
            )}

            <div className="modal-actions">
              <button
                type="button"
                className="btn-outline"
                onClick={handleCancel}
                disabled={isApplyingDiscount}
              >
                Cancelar
              </button>
              <button
                type="submit"
                className="btn-primary"
                disabled={isApplyingDiscount || !discountValue}
              >
                {isApplyingDiscount ? 'Aplicando...' : 'Aplicar Desconto'}
              </button>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
};
