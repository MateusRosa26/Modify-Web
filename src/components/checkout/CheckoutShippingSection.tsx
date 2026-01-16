import React from 'react';
import { useShippingCalculation } from '@hooks/checkout/useShippingCalculation';
import './CheckoutShippingSection.css';

interface CheckoutShippingSectionProps {
  selectedAddressId: string | null;
  selectedShippingId: string | null;
  onShippingSelect: (shippingId: string, price: number) => void;
}

export const CheckoutShippingSection: React.FC<CheckoutShippingSectionProps> = ({
  selectedAddressId,
  selectedShippingId,
  onShippingSelect,
}) => {
  const { shippingOptions, isLoading, error } = useShippingCalculation({
    selectedAddressId,
  });

  if (!selectedAddressId) {
    return (
      <div className="checkout-shipping-section">
        <h3 className="section-title">Frete</h3>
        <p className="shipping-message">
          Selecione um endereço de entrega para calcular o frete.
        </p>
      </div>
    );
  }

  return (
    <div className="checkout-shipping-section">
      <h3 className="section-title">Frete</h3>

      {isLoading && (
        <div className="shipping-loading">
          <p>Calculando opções de frete...</p>
        </div>
      )}

      {error && (
        <div className="shipping-error">
          <p>{error}</p>
        </div>
      )}

      {!isLoading && !error && shippingOptions.length > 0 && (
        <div className="shipping-options">
          {shippingOptions.map((option) => (
            <div
              key={option.id}
              className={`shipping-option ${selectedShippingId === option.id ? 'selected' : ''}`}
              onClick={() => onShippingSelect(option.id, option.price)}
            >
              <div className="shipping-radio">
                <input
                  type="radio"
                  name="shipping-option"
                  checked={selectedShippingId === option.id}
                  onChange={() => onShippingSelect(option.id, option.price)}
                />
              </div>
              <div className="shipping-content">
                <div className="shipping-header">
                  <div>
                    <h4>{option.name}</h4>
                    {option.company && (
                      <p className="shipping-company">{option.company}</p>
                    )}
                  </div>
                  <span className="shipping-price">
                    R$ {option.price.toFixed(2).replace('.', ',')}
                  </span>
                </div>
                <p className="shipping-estimate">
                  Entrega em até {option.estimatedDays} dias úteis
                </p>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

