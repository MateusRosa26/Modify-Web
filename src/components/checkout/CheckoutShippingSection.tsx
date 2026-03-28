import React from 'react';
import { useShippingCalculation } from '@hooks/checkout/useShippingCalculation';
import { useFreeShippingRule } from '@hooks/checkout/useFreeShippingRule';
import { formatCurrency } from '@utils/formatters';
import { formatDeliveryDate } from './CheckoutDeliveryDate';
import s from './CheckoutShippingSection.module.css';

interface CheckoutShippingSectionProps {
  selectedAddressId: string | null;
  selectedShippingId: string | null;
  subtotal: number;
  onShippingSelect: (shippingId: string, price: number, name?: string, estimatedDays?: number) => void;
}

export const CheckoutShippingSection: React.FC<CheckoutShippingSectionProps> = ({
  selectedAddressId,
  selectedShippingId,
  subtotal,
  onShippingSelect,
}) => {
  const { shippingOptions, isLoading, error } = useShippingCalculation({
    selectedAddressId,
  });
  const rule = useFreeShippingRule();

  const isFreeShipping = rule.enabled && subtotal >= rule.minAmount;

  const handleSelect = (optionId: string, originalPrice: number, name?: string, company?: string, estimatedDays?: number) => {
    // Salvar "Empresa — Serviço" (ex: "Jadlog — Express") para identificação da transportadora
    const fullName = company && name ? `${company} — ${name}` : (company || name);
    onShippingSelect(optionId, isFreeShipping ? 0 : originalPrice, fullName, estimatedDays);
  };

  if (!selectedAddressId) {
    return (
      <div className={s['checkout-shipping-section']}>
        <h3 className="section-title">Frete</h3>
        <p className={s['shipping-message']}>
          Selecione um endereço de entrega para calcular o frete.
        </p>
      </div>
    );
  }

  return (
    <div className={s['checkout-shipping-section']}>
      <h3 className="section-title">Frete</h3>

      {isFreeShipping && (
        <div className={s['shipping-free-banner']}>
          🎉 Parabéns! Seu pedido tem <strong>frete grátis</strong> acima de {formatCurrency(rule.minAmount)}.
        </div>
      )}

      {isLoading && (
        <div className={s['shipping-loading']}>
          <p>Calculando opções de frete...</p>
        </div>
      )}

      {error && (
        <div className={s['shipping-error']}>
          <p>{error}</p>
        </div>
      )}

      {!isLoading && !error && shippingOptions.length > 0 && (
        <div className={s['shipping-options']}>
          {shippingOptions.map((option) => (
            <div
              key={option.id}
              className={`${s['shipping-option']} ${selectedShippingId === option.id ? s.selected : ''}`}
              onClick={() => handleSelect(option.id, option.price, option.name, option.company, option.estimatedDays)}
            >
              <div className={s['shipping-radio']}>
                <input
                  type="radio"
                  name="shipping-option"
                  checked={selectedShippingId === option.id}
                  onChange={() => handleSelect(option.id, option.price, option.name, option.company, option.estimatedDays)}
                />
              </div>
              <div className={s['shipping-content']}>
                <div className={s['shipping-header']}>
                  <div>
                    <h4>{option.name}</h4>
                    {option.company && (
                      <p className={s['shipping-company']}>{option.company}</p>
                    )}
                  </div>
                  {isFreeShipping ? (
                    <span className={`${s['shipping-price']} ${s['shipping-price-free']}`}>Grátis</span>
                  ) : (
                    <span className={s['shipping-price']}>
                      {formatCurrency(option.price)}
                    </span>
                  )}
                </div>
                <p className={s['shipping-estimate']}>
                  {formatDeliveryDate(option.estimatedDays)}
                </p>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
