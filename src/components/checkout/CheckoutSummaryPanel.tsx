import React, { useState, useEffect, useRef, useCallback } from 'react';
import { Link } from 'react-router-dom';
import { FiChevronDown, FiChevronUp } from 'react-icons/fi';
import { useCart } from '@contexts/CartContext';
import { useCheckoutContext } from '@contexts/CheckoutContext';
import { useValidateCoupon } from '@hooks/checkout/useValidateCoupon';
import { PENDING_COUPON_KEY } from '@components/coupons/CouponCard';
import { useValidateReferralCode } from '@hooks/referral/use-validate-referral-code';
import { getSavedReferralCode } from '@hooks/referral/use-referral-tracking';
import { formatCurrency } from '@utils/formatters';
import { ROUTES } from '@constants/routes';
import s from './CheckoutSummaryPanel.module.css';

interface CheckoutSummaryPanelProps {
  mode: 'sidebar' | 'collapsible';
}

export const CheckoutSummaryPanel: React.FC<CheckoutSummaryPanelProps> = ({ mode }) => {
  const { checkoutItems, checkoutTotalPrice } = useCart();
  const { state, applyCoupon, removeCoupon, applyReferral, removeReferral } = useCheckoutContext();
  const { validateCoupon } = useValidateCoupon();
  const { validateReferralCode } = useValidateReferralCode();

  const [isOpen, setIsOpen] = useState(false);
  const [couponExpanded, setCouponExpanded] = useState(false);
  const [couponInput, setCouponInput] = useState('');
  const [couponError, setCouponError] = useState<string | null>(null);
  const [couponLoading, setCouponLoading] = useState(false);
  const hasAutoApplied = useRef(false);

  const subtotal = checkoutTotalPrice;
  const total = subtotal + state.shippingCost - state.discountAmount;
  const installment = total / 3;

  const handleApplyCode = useCallback(async (code: string) => {
    const trimmed = code.trim().toUpperCase();
    if (!trimmed) {
      setCouponError('Por favor, insira um código');
      return;
    }

    setCouponLoading(true);
    setCouponError(null);

    try {
      // Try as coupon first
      const result = await validateCoupon(trimmed, checkoutItems);
      applyCoupon(trimmed, result.discountAmount, result.subsidyType);
      setCouponInput('');
      setCouponExpanded(false);
      return;
    } catch {
      // Not a valid coupon — try as referral code
    }

    try {
      const refResult = await validateReferralCode(trimmed, checkoutTotalPrice);
      applyReferral(trimmed, refResult.discountAmount, refResult.affiliateId);
      setCouponInput('');
      setCouponExpanded(false);
    } catch (err) {
      setCouponError(err instanceof Error ? err.message : 'Código inválido');
    } finally {
      setCouponLoading(false);
    }
  }, [validateCoupon, validateReferralCode, checkoutItems, checkoutTotalPrice, applyCoupon, applyReferral]);

  // Auto-apply pending coupon or saved referral code from localStorage
  useEffect(() => {
    if (state.couponCode || state.referralCode || hasAutoApplied.current) return;
    try {
      const pending = localStorage.getItem(PENDING_COUPON_KEY);
      if (pending) {
        localStorage.removeItem(PENDING_COUPON_KEY);
        hasAutoApplied.current = true;
        setCouponLoading(true);
        handleApplyCode(pending).finally(() => setCouponLoading(false));
        return;
      }
      const savedRef = getSavedReferralCode();
      if (savedRef) {
        hasAutoApplied.current = true;
        setCouponInput(savedRef);
        setCouponExpanded(true);
      }
    } catch {
      // localStorage blocked
    }
  }, [state.couponCode, state.referralCode, handleApplyCode]);

  const itemsList = (
    <ul className={s['items-list']}>
      {checkoutItems.map((item) => (
        <li key={item.id} className={s['item-row']}>
          <img
            src={item.image}
            alt={item.name}
            className={s['item-thumb']}
            width={48}
            height={48}
          />
          <div className={s['item-details']}>
            <span className={s['item-name']}>{item.name}</span>
            <span className={s['item-meta']}>
              Tam {item.size} · {item.color.name} · Qty {item.quantity}
            </span>
          </div>
          <span className={s['item-price']}>{formatCurrency(item.price * item.quantity)}</span>
        </li>
      ))}
    </ul>
  );

  const appliedCode = state.couponCode || state.referralCode;

  const totalsBlock = (
    <div className={s['totals']}>
      <div className={s['totals-row']}>
        <span>Subtotal</span>
        <span>{formatCurrency(subtotal)}</span>
      </div>

      {state.selectedShippingId !== null && state.shippingCost === 0 ? (
        <div className={`${s['totals-row']} ${s['free-shipping']}`}>
          <span>Frete</span>
          <span>Grátis</span>
        </div>
      ) : state.shippingCost > 0 ? (
        <div className={s['totals-row']}>
          <span>Frete</span>
          <span>{formatCurrency(state.shippingCost)}</span>
        </div>
      ) : null}

      {state.discountAmount > 0 && (
        <div className={`${s['totals-row']} ${s['discount-row']}`}>
          <span>Desconto{appliedCode ? ` (${appliedCode})` : ''}</span>
          <span>-{formatCurrency(state.discountAmount)}</span>
        </div>
      )}
    </div>
  );

  const isCodeApplied = !!(state.couponCode || state.referralCode);
  const appliedLabel = state.referralCode ? 'Código de indicação aplicado' : undefined;

  const handleRemoveCode = () => {
    if (state.referralCode) {
      removeReferral();
    } else {
      removeCoupon();
    }
  };

  const couponBlock = (
    <div className={s['coupon-area']}>
      {isCodeApplied ? (
        <div className={s['coupon-applied']}>
          <div className={s['coupon-applied-info']}>
            <span className={s['coupon-applied-code']}>
              {appliedLabel ? `${appliedLabel} — ` : ''}{appliedCode}
            </span>
            <span className={s['coupon-applied-discount']}>
              -{formatCurrency(state.discountAmount)}
            </span>
          </div>
          <button className={s['coupon-remove-btn']} onClick={handleRemoveCode}>
            Remover
          </button>
        </div>
      ) : (
        <>
          {!couponExpanded && (
            <button
              className={s['coupon-trigger']}
              onClick={() => setCouponExpanded(true)}
            >
              Tem cupom ou código de indicação?
            </button>
          )}
          {couponExpanded && (
            <div className={s['coupon-input-row']}>
              <input
                type="text"
                className={s['coupon-input']}
                placeholder="Código do cupom ou indicação"
                value={couponInput}
                onChange={(e) => {
                  setCouponInput(e.target.value);
                  setCouponError(null);
                }}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') handleApplyCode(couponInput);
                }}
                disabled={couponLoading}
                autoFocus
              />
              <button
                className={s['coupon-apply-btn']}
                onClick={() => handleApplyCode(couponInput)}
                disabled={couponLoading || !couponInput.trim()}
              >
                {couponLoading ? '...' : 'Aplicar'}
              </button>
            </div>
          )}
          {couponError && <p className={s['coupon-error']}>{couponError}</p>}
        </>
      )}
    </div>
  );

  const totalFinal = (
    <div className={s['total-final']}>
      <div className={s['total-final-row']}>
        <span className={s['total-label']}>Total</span>
        <span className={s['total-value']}>{formatCurrency(total)}</span>
      </div>
      <p className={s['installment-hint']}>ou 3x de {formatCurrency(installment)}</p>
    </div>
  );

  if (mode === 'collapsible') {
    return (
      <div className={s['collapsible-wrapper']}>
        <button
          className={s['collapsible-trigger']}
          onClick={() => setIsOpen((prev) => !prev)}
          aria-expanded={isOpen}
        >
          <span className={s['collapsible-label']}>
            {isOpen ? 'Ocultar resumo do pedido' : 'Ver resumo do pedido'}
            {isOpen ? <FiChevronUp className={s['chevron']} /> : <FiChevronDown className={s['chevron']} />}
          </span>
          <span className={s['collapsible-total']}>{formatCurrency(total)}</span>
        </button>

        {isOpen && (
          <div className={s['collapsible-body']}>
            {itemsList}
            <Link to={ROUTES.HOME} className={s['edit-cart-link']}>
              Editar carrinho
            </Link>
            <div className={s['divider']} />
            {totalsBlock}
            {couponBlock}
            <div className={s['divider']} />
            {totalFinal}
          </div>
        )}
      </div>
    );
  }

  // sidebar mode
  return (
    <aside className={s['sidebar-card']}>
      <h2 className={s['sidebar-title']}>Resumo do Pedido</h2>
      {itemsList}
      <Link to={ROUTES.HOME} className={s['edit-cart-link']}>
        Editar carrinho
      </Link>
      <div className={s['divider']} />
      {totalsBlock}
      {couponBlock}
      <div className={s['divider']} />
      {totalFinal}
    </aside>
  );
};
