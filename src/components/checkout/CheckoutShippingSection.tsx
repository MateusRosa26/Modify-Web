import React, { useEffect, useLayoutEffect, useRef } from 'react';
import { FiTruck } from 'react-icons/fi';
import { useShippingCalculation } from '@hooks/checkout/useShippingCalculation';
import { useFreeShippingRule } from '@hooks/checkout/useFreeShippingRule';
import { useUserAddresses } from '@hooks/user/use-user-addresses';
import { useShippingSelection } from '@hooks/shipping/useShippingSelection';
import { useCart } from '@contexts/CartContext';
import { formatCurrency } from '@utils/formatters';
import { formatDeliveryDate } from './CheckoutDeliveryDate';
import s from './CheckoutShippingSection.module.css';

interface CheckoutShippingSectionProps {
  selectedAddressId: string | null;
  selectedShippingId: string | null;
  sellerId: string | null;
  subtotal: number;
  couponDiscountType?: 'percentage' | 'fixed' | 'free_shipping' | null;
  onShippingSelect: (shippingId: string, price: number, name?: string, estimatedDays?: number, immediate?: boolean) => void;
}

export const CheckoutShippingSection: React.FC<CheckoutShippingSectionProps> = ({
  selectedAddressId,
  selectedShippingId,
  sellerId,
  subtotal,
  couponDiscountType,
  onShippingSelect,
}) => {
  const { shippingOptions, isLoading, error } = useShippingCalculation({
    selectedAddressId,
  });
  const rule = useFreeShippingRule();
  const { isLoaded: ruleLoaded } = rule;

  const isFreeShipping = rule.enabled && subtotal >= rule.minAmount;
  const hasFreeShippingCoupon = couponDiscountType === 'free_shipping';

  const { getSelection } = useShippingSelection();
  const { checkoutItems } = useCart();
  const { addresses } = useUserAddresses();
  const hasAutoSelected = useRef(false);
  const hasCouponAutoSelected = useRef(false);

  // Find the cheapest option
  const cheapestOption = shippingOptions.length > 0
    ? shippingOptions.reduce((min, opt) => opt.price < min.price ? opt : min, shippingOptions[0])
    : null;

  // Auto-select cheapest when free_shipping coupon is active
  useLayoutEffect(() => {
    if (!hasFreeShippingCoupon || hasCouponAutoSelected.current || isLoading || shippingOptions.length === 0 || !cheapestOption) return;

    // If the cheapest is already selected, skip
    if (selectedShippingId === cheapestOption.id) return;

    hasCouponAutoSelected.current = true;
    const fullName = cheapestOption.company && cheapestOption.name
      ? `${cheapestOption.company} — ${cheapestOption.name}`
      : (cheapestOption.company || cheapestOption.name);
    onShippingSelect(cheapestOption.id, cheapestOption.price, fullName, cheapestOption.estimatedDays, true);
  }, [hasFreeShippingCoupon, isLoading, shippingOptions, cheapestOption, selectedShippingId, onShippingSelect]);

  // Reset coupon auto-select when coupon is removed
  useEffect(() => {
    if (!hasFreeShippingCoupon) {
      hasCouponAutoSelected.current = false;
    }
  }, [hasFreeShippingCoupon]);

  // Auto-select from saved shipping preference (only when no free_shipping coupon)
  // useLayoutEffect: completes before paint — user never sees the shipping section flash
  useLayoutEffect(() => {
    if (hasFreeShippingCoupon) return;
    if (hasAutoSelected.current || isLoading || !ruleLoaded || shippingOptions.length === 0 || !sellerId || selectedShippingId) return;

    const sellerCheckoutItems = checkoutItems.filter(i => i.sellerId === sellerId);
    const saved = getSelection(sellerId, sellerCheckoutItems);
    if (!saved) return;

    // Validate CEP matches
    const address = addresses.find(a => a.id === selectedAddressId);
    if (!address) return;
    const addressCep = address.postal_code.replace(/\D/g, '');
    const savedCep = saved.cep.replace(/\D/g, '');
    if (addressCep !== savedCep) return;

    // Find matching option in fresh quote
    const match = shippingOptions.find(opt => opt.id === saved.shippingId);
    if (!match) return;

    hasAutoSelected.current = true;
    const fullName = match.company && match.name ? `${match.company} — ${match.name}` : (match.company || match.name);
    onShippingSelect(match.id, isFreeShipping ? 0 : match.price, fullName, match.estimatedDays, true);
  }, [hasFreeShippingCoupon, isLoading, ruleLoaded, shippingOptions, sellerId, selectedShippingId, selectedAddressId, addresses, getSelection, onShippingSelect, isFreeShipping]);

  // Reset auto-select flag when address changes
  useEffect(() => {
    hasAutoSelected.current = false;
    hasCouponAutoSelected.current = false;
  }, [selectedAddressId]);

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

      {isFreeShipping && !hasFreeShippingCoupon && (
        <div className={s['shipping-free-banner']}>
          Seu pedido tem <strong>frete grátis</strong> acima de {formatCurrency(rule.minAmount)}.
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

      {/* Cupom de frete grátis: mostra apenas o frete mais barato, sem escolha */}
      {!isLoading && !error && hasFreeShippingCoupon && cheapestOption && (
        <>
          <div className={s['shipping-coupon-banner']}>
            <FiTruck size={18} />
            <span>Cupom de <strong>frete grátis</strong> aplicado — envio pelo menor custo</span>
          </div>
          <div className={`${s['shipping-option']} ${s.selected} ${s['shipping-option-locked']}`}>
            <div className={s['shipping-content']}>
              <div className={s['shipping-header']}>
                <div>
                  <h4>{cheapestOption.name}</h4>
                  {cheapestOption.company && (
                    <p className={s['shipping-company']}>{cheapestOption.company}</p>
                  )}
                </div>
                <div className={s['shipping-price-coupon']}>
                  <span className={s['shipping-price-original']}>{formatCurrency(cheapestOption.price)}</span>
                  <span className={s['shipping-price-free']}>Grátis</span>
                </div>
              </div>
              <p className={s['shipping-estimate']}>
                {formatDeliveryDate(cheapestOption.estimatedDays)}
              </p>
            </div>
          </div>
        </>
      )}

      {/* Sem cupom free_shipping: exibe opções normais */}
      {!isLoading && !error && !hasFreeShippingCoupon && shippingOptions.length > 0 && (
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
