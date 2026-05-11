// src/components/checkout/CheckoutPaymentStepV2.tsx
import React, { useState, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { useCart } from '@contexts/CartContext';
import { useCheckoutContext } from '@contexts/CheckoutContext';
import { useCreateOrder } from '@hooks/checkout/useCreateOrder';
import { useTransparentPayment, translateMpError, type TransparentPaymentResult, type CardInputs, type InstallmentOption } from '@hooks/checkout/useTransparentPayment';
import { InstallmentSelector } from './InstallmentSelector';
import { useCanTrackMetaPixel } from '@hooks/analytics/use-can-track-meta-pixel';
import { useAuthSupabase } from '@hooks/auth/use-auth-supabase';
import { trackMetaPixelEvent } from '@utils/meta-pixel';
import { formatCurrency } from '@utils/formatters';
import { supabase } from '@lib/supabase';
import { ThreeDsChallengeModal } from './ThreeDsChallengeModal';
import { CardBrandDisplay, detectBrandFromBin, type CardBrand } from './CardBrandIcon';
import { PixResultInline } from './PixResultInline';
import { CheckoutTrustBadges, CheckoutProcessorBadge } from './CheckoutTrustBadges';
import { useShippingSelection } from '@hooks/shipping/useShippingSelection';
import './CheckoutPaymentStepV2.css';

const sleep = (ms: number) => new Promise(resolve => setTimeout(resolve, ms));

type PaymentTab = 'credit_card' | 'pix';

interface PaymentResult {
  type: 'success' | 'pending_pix' | 'pending_card' | 'rejected';
  data: TransparentPaymentResult;
}

export const CheckoutPaymentStepV2: React.FC = () => {
  const { checkoutItems: cartItems, checkoutTotalPrice: totalPrice, removeFromCart, setCheckoutScope } = useCart();
  const { state } = useCheckoutContext();
  const { clearAll: clearShippingSelections } = useShippingSelection();
  const { user } = useAuthSupabase();
  const canTrackMetaPixel = useCanTrackMetaPixel();
  const navigate = useNavigate();
  const { createOrder, isLoading: isCreatingOrder, error: orderError } = useCreateOrder();
  const {
    isSdkLoaded,
    processCardPayment,
    processPixPayment,
    getCardBrand,
    getInstallmentOptions,
    isProcessing,
    error: paymentError,
  } = useTransparentPayment();

  // Buscar CPF e nome do cadastro do usuário para pré-preencher
  const { data: userData } = useQuery({
    queryKey: ['checkout-user-identity', user?.id],
    queryFn: async () => {
      const { data } = await supabase
        .from('users')
        .select('cpf, first_name, last_name')
        .eq('id', user!.id)
        .single();
      return data;
    },
    staleTime: Infinity,
    enabled: !!user?.id,
  });

  // Dados do cartão (inputs normais — sem iframes)
  const [cardType, setCardType] = useState<'credit' | 'debit'>('credit');
  const [cardNumber, setCardNumber] = useState('');
  const [cardholderName, setCardholderName] = useState('');
  const [expiry, setExpiry] = useState('');
  const [cvv, setCvv] = useState('');
  const [cardCpf, setCardCpf] = useState('');
  const [detectedBrand, setDetectedBrand] = useState<CardBrand>('unknown');
  const [installmentOptions, setInstallmentOptions] = useState<InstallmentOption[]>([]);
  const [selectedInstallments, setSelectedInstallments] = useState(1);
  const [loadingInstallments, setLoadingInstallments] = useState(false);
  const [loadingMessage, setLoadingMessage] = useState('Processando...');
  const loadingTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const brandDebounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const [activeTab, setActiveTab] = useState<PaymentTab>('credit_card');
  const [customerNotes, setCustomerNotes] = useState('');
  const [paymentResult, setPaymentResult] = useState<PaymentResult | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});

  const startLoadingMessages = () => {
    setLoadingMessage('Processando...');
    let step = 0;
    loadingTimerRef.current = setInterval(() => {
      step++;
      if (step === 1) setLoadingMessage('Comunicando com a operadora...');
      else if (step === 2) setLoadingMessage('Quase la, aguarde...');
      else setLoadingMessage('Ainda processando, nao feche esta pagina...');
    }, 4000);
  };

  const stopLoadingMessages = () => {
    if (loadingTimerRef.current) {
      clearInterval(loadingTimerRef.current);
      loadingTimerRef.current = null;
    }
    setLoadingMessage('Processando...');
  };

  const validateField = (name: string, value: string) => {
    let error = '';
    switch (name) {
      case 'cardNumber': {
        const digits = value.replace(/\D/g, '');
        if (digits.length > 0 && digits.length < 13) error = 'Numero incompleto';
        break;
      }
      case 'expiry': {
        if (value.length > 0 && value.length < 5) {
          error = 'Use o formato MM/AA';
        } else if (value.length === 5) {
          const [mm, yy] = value.split('/');
          const month = parseInt(mm, 10);
          const year = parseInt(`20${yy}`, 10);
          const now = new Date();
          if (month < 1 || month > 12) error = 'Mes invalido';
          else if (year < now.getFullYear() || (year === now.getFullYear() && month < now.getMonth() + 1))
            error = 'Cartao expirado';
        }
        break;
      }
      case 'cvv':
        if (value.length > 0 && value.length < 3) error = 'CVV incompleto';
        break;
      case 'cardholderName':
        if (value.length > 0 && value.trim().length < 3) error = 'Nome muito curto';
        break;
      case 'cardCpf':
      case 'payerCpf': {
        const digits = value.replace(/\D/g, '');
        if (digits.length > 0 && digits.length < 11) error = 'CPF incompleto';
        else if (digits.length === 11 && /^(\d)\1{10}$/.test(digits)) error = 'CPF invalido';
        break;
      }
    }
    setFieldErrors(prev => {
      if (error) return { ...prev, [name]: error };
      const next = { ...prev };
      delete next[name];
      return next;
    });
  };

  // Dados do pagador para Pix
  const [payerCpf, setPayerCpf] = useState('');

  // Pré-preencher campos com dados do cadastro
  useEffect(() => {
    if (!userData) return;
    if (userData.cpf) {
      const d = userData.cpf.replace(/\D/g, '');
      const formatted = d.replace(/(\d{3})(\d{3})(\d{3})(\d{2})/, '$1.$2.$3-$4');
      if (!payerCpf) setPayerCpf(formatted);
      if (!cardCpf) setCardCpf(formatted);
    }
  }, [userData]);

  // Controle: pedido criado antes de processar pagamento
  const [createdOrderId, setCreatedOrderId] = useState<string | null>(null);
  const [createdOrderNumber, setCreatedOrderNumber] = useState<string | null>(null);
  const [cardFailCount, setCardFailCount] = useState(0);
  const [isPreparingOrder, setIsPreparingOrder] = useState(false);
  const [threeDsInfo, setThreeDsInfo] = useState<{ external_resource_url: string } | null>(null);

  const subtotal = totalPrice;
  const total = subtotal + state.shippingCost - state.discountAmount;

  const isLoading = isCreatingOrder || isProcessing || isPreparingOrder;

  // Beforeunload warning during payment processing
  useEffect(() => {
    if (!isLoading) return;
    const handler = (e: BeforeUnloadEvent) => { e.preventDefault(); };
    window.addEventListener('beforeunload', handler);
    return () => window.removeEventListener('beforeunload', handler);
  }, [isLoading]);


  const handleTabChange = (tab: PaymentTab) => {
    setActiveTab(tab);
    setFormError(null);
  };

  // Passo 1: criar pedido (compartilhado entre todos os métodos)
  const prepareOrder = async (): Promise<string> => {
    if (createdOrderId) return createdOrderId; // evitar duplicata

    setIsPreparingOrder(true);
    try {
      const order = await createOrder({
        cartItems,
        subtotal: totalPrice,
        shippingAddressId: state.selectedAddressId!,
        shippingCost: state.shippingCost,
        shippingOptionId: state.selectedShippingId!,
        shippingOptionName: state.selectedShippingName,
        shippingEstimatedDays: state.shippingEstimatedDays,
        couponCode: state.couponCode,
        discountAmount: state.discountAmount,
        couponSubsidyType: state.couponSubsidyType,
        couponSource: state.couponSource,
        campaignId: state.campaignId,
        couponCodeId: state.couponCodeId,
        customerNotes,
      });
      setCreatedOrderId(order.id);
      setCreatedOrderNumber(order.order_number);
      return order.id;
    } finally {
      setIsPreparingOrder(false);
    }
  };

  // H-5: registra o evento de compra e exibe resultado — limpeza do carrinho ocorre
  // somente quando o usuário navega via CTA, evitando race condition com CheckoutPageV2
  const handleSuccess = (result: TransparentPaymentResult) => {
    trackMetaPixelEvent(canTrackMetaPixel, 'Purchase', {
      order_id: result.order_id,
      value: total,
      currency: 'BRL',
      content_ids: cartItems.map(i => i.productId),
      num_items: cartItems.reduce((s, i) => s + i.quantity, 0),
    });
    setPaymentResult({ type: 'success', data: result });
  };

  const handleSuccessNavigate = (orderId: string) => {
    cartItems.forEach(item => removeFromCart(item.id));
    setCheckoutScope(null);
    clearShippingSelections();
    navigate(`/minha-conta/pedidos/${orderId}`);
  };

  // Handler: cartão de crédito
  const handleCardPayment = async () => {
    if (!user?.email) {
      setFormError('Sua sessão expirou. Faça login novamente.');
      return;
    }
    if (!cardNumber || cardNumber.replace(/\s/g, '').length < 13) {
      setFormError('Número do cartão inválido.');
      return;
    }
    if (!expiry || expiry.length < 5) {
      setFormError('Validade inválida. Use o formato MM/AA.');
      return;
    }
    if (!cvv || cvv.length < 3) {
      setFormError('CVV inválido.');
      return;
    }
    if (!cardholderName.trim()) {
      setFormError('Nome no cartão obrigatório.');
      return;
    }
    if (!cardCpf || cardCpf.replace(/\D/g, '').length !== 11) {
      setFormError('CPF inválido.');
      return;
    }
    setFormError(null);

    const inputs: CardInputs = { cardNumber, cardholderName, expiry, cvv, cpf: cardCpf, cardType };

    try {
      startLoadingMessages();
      const orderId = await prepareOrder();
      const result = await processCardPayment({
        orderId,
        payerEmail: user.email,
        cardInputs: inputs,
        installments: cardType === 'credit' ? selectedInstallments : 1,
      });

      if (result.status === 'approved') {
        navigate(`/minha-conta/pedidos/${result.order_id}/status?status=approved`, {
          state: { fromCheckout: true },
        });
      } else if (result.status === 'rejected') {
        navigate(`/minha-conta/pedidos/${result.order_id}/status?status=rejected`, {
          state: { fromCheckout: true },
        });
      } else if (result.status_detail === 'pending_challenge' && result.three_ds_info?.external_resource_url) {
        setThreeDsInfo(result.three_ds_info);
      } else {
        navigate(`/minha-conta/pedidos/${result.order_id}/status?status=pending`, {
          state: { fromCheckout: true },
        });
      }
    } catch (err) {
      setCreatedOrderId(null); // reset so a new order is created on retry
      setFormError(err instanceof Error ? err.message : 'Erro ao processar pagamento');
    } finally {
      stopLoadingMessages();
    }
  };

  // Handler: Pix
  const handlePixPayment = async () => {
    if (!user?.email) {
      setFormError('Sua sessão expirou. Faça login novamente.');
      return;
    }
    if (!payerCpf || payerCpf.replace(/\D/g, '').length !== 11) {
      setFormError('CPF inválido. Digite os 11 dígitos.');
      return;
    }
    setFormError(null);
    try {
      startLoadingMessages();
      const orderId = await prepareOrder();
      const result = await processPixPayment({ orderId, payerEmail: user.email, payerCpf });

      const { data: orderRow } = await supabase
        .from('orders')
        .select('pix_access_token')
        .eq('id', result.order_id)
        .single();
      const token = (orderRow as { pix_access_token?: string } | null)?.pix_access_token ?? '';

      navigate(`/pedido/${result.order_id}/pix?token=${token}`, {
        state: { fromCheckout: true },
      });
    } catch (err) {
      setCreatedOrderId(null);
      setFormError(err instanceof Error ? err.message : 'Erro ao gerar Pix');
    } finally {
      stopLoadingMessages();
    }
  };

  const handleChallengeComplete = async () => {
    setThreeDsInfo(null);
    if (!createdOrderId) return;

    // Phase 1: Quick DB polls (webhook may have already updated)
    for (let i = 0; i < 3; i++) {
      const { data } = await supabase
        .from('orders')
        .select('payment_status')
        .eq('id', createdOrderId)
        .maybeSingle();

      if (data?.payment_status === 'PAID') {
        handleSuccess({ payment_id: 0, status: 'approved', order_id: createdOrderId });
        return;
      }
      if (data?.payment_status === 'FAILED') {
        setPaymentResult({ type: 'rejected', data: { payment_id: 0, status: 'rejected', order_id: createdOrderId } });
        return;
      }
      if (i < 2) await sleep(2000);
    }

    // Phase 2: Webhook didn't update in time — query MP API directly via edge function
    for (let i = 0; i < 3; i++) {
      try {
        const { data, error } = await supabase.functions.invoke('get-payment-status', {
          body: { order_id: createdOrderId },
        });

        if (!error && data?.payment_status === 'PAID') {
          handleSuccess({ payment_id: 0, status: 'approved', order_id: createdOrderId });
          return;
        }
        if (!error && data?.payment_status === 'FAILED') {
          setPaymentResult({ type: 'rejected', data: { payment_id: 0, status: 'rejected', order_id: createdOrderId } });
          return;
        }
      } catch (err) {
        console.error('Erro ao verificar status do pagamento:', err);
      }
      if (i < 2) await sleep(3000);
    }

    // Final fallback: still pending after all attempts
    setPaymentResult({ type: 'pending_card', data: { payment_id: 0, status: 'pending', order_id: createdOrderId } });
  };

  const handleChallengeTimeout = () => {
    setThreeDsInfo(null);
    setPaymentResult({ type: 'pending_card', data: { payment_id: 0, status: 'pending', order_id: createdOrderId ?? '' } });
  };

  // M-5: checar também carrinho não vazio e total > 0
  const canPay = !!state.selectedAddressId && !!state.selectedShippingId && cartItems.length > 0 && total > 0;

  // ── Tela de resultado ──────────────────────────────────────────────────────
  if (paymentResult) {
    if (paymentResult.type === 'pending_pix') {
      return (
        <PixResultInline
          result={paymentResult.data}
          total={total}
          onSuccessNavigate={handleSuccessNavigate}
        />
      );
    }

    return (
      <div className="ct-result">

        {paymentResult.type === 'success' && (
          <div className="ct-result__card ct-result__card--success">
            <div className="ct-result__icon-wrap ct-result__icon-wrap--success">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                <polyline points="20 6 9 17 4 12" />
              </svg>
            </div>
            <h2 className="ct-result__title">Pedido Confirmado!</h2>
            {createdOrderNumber && (
              <p className="ct-result__order-number">Pedido #{createdOrderNumber}</p>
            )}
            <p className="ct-result__desc">Seu pagamento foi aprovado. Você receberá a confirmação por e-mail em breve.</p>
            <div className="ct-result__summary">
              <span className="ct-result__summary-label">Total pago</span>
              <span className="ct-result__summary-value">{formatCurrency(total)}</span>
            </div>
            <button className="ct-result__btn ct-result__btn--primary" onClick={() => handleSuccessNavigate(paymentResult.data.order_id)}>
              Ver Meu Pedido
            </button>
          </div>
        )}

        {paymentResult.type === 'pending_card' && (
          <div className="ct-result__card ct-result__card--pending">
            <div className="ct-result__icon-wrap ct-result__icon-wrap--pending">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/>
              </svg>
            </div>
            <h2 className="ct-result__title">Pagamento em Análise</h2>
            {createdOrderNumber && (
              <p className="ct-result__order-number">Pedido #{createdOrderNumber}</p>
            )}
            <p className="ct-result__desc">Seu pagamento está sendo processado. Você receberá a confirmação por e-mail assim que for aprovado.</p>
            <button className="ct-result__btn ct-result__btn--primary" onClick={() => navigate(`/minha-conta/pedidos/${paymentResult.data.order_id}`)}>
              Acompanhar Pedido
            </button>
          </div>
        )}

        {paymentResult.type === 'rejected' && (
          <div className="ct-result__card ct-result__card--rejected">
            <div className="ct-result__icon-wrap ct-result__icon-wrap--rejected">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                <line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/>
              </svg>
            </div>
            <h2 className="ct-result__title">Pagamento Recusado</h2>
            <p className="ct-result__desc">
              {translateMpError(paymentResult.data.status_detail ?? '')}
            </p>
            {cardFailCount >= 2 && (
              <div className="ct-pix-suggestion">
                <p>Pague com Pix para aprovacao imediata!</p>
                <button
                  className="ct-result__btn ct-result__btn--primary"
                  onClick={() => {
                    setPaymentResult(null);
                    setCreatedOrderId(null);
                    setCreatedOrderNumber(null);
                    setActiveTab('pix');
                  }}
                >
                  Pagar com Pix
                </button>
              </div>
            )}
            <button
              className="ct-result__btn ct-result__btn--primary"
              onClick={() => {
                setPaymentResult(null);
                setCreatedOrderId(null);
                setCreatedOrderNumber(null);
                setCardFailCount(prev => prev + 1);
                // Don't clear card form fields — user can retry with same or edited data
              }}
            >
              Tentar Novamente
            </button>
            <button className="ct-result__btn ct-result__btn--ghost" onClick={() => navigate('/minha-conta/pedidos')}>
              Ver Meus Pedidos
            </button>
          </div>
        )}

      </div>
    );
  }

  // ── Formulário principal ──────────────────────────────────────────────────
  return (
    <div className="ct-payment">
      {/* Erros */}
      {(orderError || paymentError || formError) && (
        <div className="ct-payment__error">
          ❌ {orderError?.message || paymentError || formError}
        </div>
      )}

      {/* Tabs de método de pagamento */}
      <div className="ct-payment__tabs">
        {(['credit_card', 'pix'] as PaymentTab[]).map(tab => (
          <button
            key={tab}
            className={`ct-payment__tab ${activeTab === tab ? 'ct-payment__tab--active' : ''}`}
            onClick={() => handleTabChange(tab)}
            disabled={isLoading}
          >
            {tab === 'credit_card' ? 'Cartao' : 'Pix'}
          </button>
        ))}
      </div>

      {/* ── Cartão ── */}
      {activeTab === 'credit_card' && (
        <div className="ct-payment__card-form">
          {!isSdkLoaded && <p className="ct-payment__loading">Carregando SDK de pagamento...</p>}
          <div className="ct-card-type">
            <button
              type="button"
              className={`ct-card-type__btn ${cardType === 'credit' ? 'ct-card-type__btn--active' : ''}`}
              onClick={() => setCardType('credit')}
            >
              Crédito
            </button>
            <button
              type="button"
              className={`ct-card-type__btn ${cardType === 'debit' ? 'ct-card-type__btn--active' : ''}`}
              onClick={() => { setCardType('debit'); setInstallmentOptions([]); setSelectedInstallments(1); }}
            >
              Débito
            </button>
          </div>
          <div className="ct-form-group">
            <label htmlFor="ct-card-number">Número do cartão</label>
            <input
              id="ct-card-number"
              className={`ct-input ${fieldErrors.cardNumber ? 'ct-input--error' : ''}`}
              type="text"
              inputMode="numeric"
              placeholder="0000 0000 0000 0000"
              maxLength={19}
              value={cardNumber}
              onChange={e => {
                const digits = e.target.value.replace(/\D/g, '').slice(0, 16);
                setCardNumber(digits.replace(/(.{4})/g, '$1 ').trim());
                // Detecção instantânea por BIN local
                setDetectedBrand(detectBrandFromBin(digits));
                // Confirmação via API do Mercado Pago a partir de 6 dígitos (com debounce)
                if (brandDebounceRef.current) clearTimeout(brandDebounceRef.current);
                if (digits.length >= 6) {
                  brandDebounceRef.current = setTimeout(() => {
                    const bin = digits.slice(0, 8);
                    getCardBrand(bin).then(result => {
                      if (result?.brand) {
                        const known: CardBrand[] = ['visa', 'master', 'elo', 'amex', 'hipercard'];
                        setDetectedBrand(known.includes(result.brand as CardBrand) ? result.brand as CardBrand : detectBrandFromBin(digits));
                      }
                    });
                    if (cardType === 'credit') {
                      setLoadingInstallments(true);
                      getInstallmentOptions(bin, total).then(options => {
                        setInstallmentOptions(options);
                        setSelectedInstallments(1);
                        setLoadingInstallments(false);
                      });
                    }
                  }, 500);
                } else {
                  setInstallmentOptions([]);
                  setSelectedInstallments(1);
                }
              }}
              onFocus={e => { const len = e.target.value.length; e.target.setSelectionRange(len, len); }}
              onBlur={() => validateField('cardNumber', cardNumber)}
              aria-invalid={!!fieldErrors.cardNumber}
              aria-describedby={fieldErrors.cardNumber ? 'ct-card-number-error' : undefined}
              autoComplete="cc-number"
              disabled={!isSdkLoaded}
            />
            {fieldErrors.cardNumber && (
              <span id="ct-card-number-error" className="ct-field-error" role="alert">{fieldErrors.cardNumber}</span>
            )}
            <CardBrandDisplay detectedBrand={detectedBrand} />
          </div>
          <div className="ct-form-row">
            <div className="ct-form-group">
              <label htmlFor="ct-expiry">Validade</label>
              <input
                id="ct-expiry"
                className={`ct-input ${fieldErrors.expiry ? 'ct-input--error' : ''}`}
                type="text"
                inputMode="numeric"
                placeholder="MM/AA"
                maxLength={5}
                value={expiry}
                onChange={e => {
                  const digits = e.target.value.replace(/\D/g, '').slice(0, 4);
                  setExpiry(digits.length > 2 ? `${digits.slice(0, 2)}/${digits.slice(2)}` : digits);
                }}
                onFocus={e => { const len = e.target.value.length; e.target.setSelectionRange(len, len); }}
                onBlur={() => validateField('expiry', expiry)}
                aria-invalid={!!fieldErrors.expiry}
                aria-describedby={fieldErrors.expiry ? 'ct-expiry-error' : undefined}
                autoComplete="cc-exp"
                disabled={!isSdkLoaded}
              />
              {fieldErrors.expiry && (
                <span id="ct-expiry-error" className="ct-field-error" role="alert">{fieldErrors.expiry}</span>
              )}
            </div>
            <div className="ct-form-group">
              <label htmlFor="ct-cvv">CVV</label>
              <input
                id="ct-cvv"
                className={`ct-input ${fieldErrors.cvv ? 'ct-input--error' : ''}`}
                type="text"
                inputMode="numeric"
                placeholder="123"
                maxLength={4}
                value={cvv}
                onChange={e => setCvv(e.target.value.replace(/\D/g, '').slice(0, 4))}
                onFocus={e => { const len = e.target.value.length; e.target.setSelectionRange(len, len); }}
                onBlur={() => validateField('cvv', cvv)}
                aria-invalid={!!fieldErrors.cvv}
                aria-describedby={fieldErrors.cvv ? 'ct-cvv-error' : undefined}
                autoComplete="cc-csc"
                disabled={!isSdkLoaded}
              />
              {fieldErrors.cvv && (
                <span id="ct-cvv-error" className="ct-field-error" role="alert">{fieldErrors.cvv}</span>
              )}
            </div>
          </div>
          <div className="ct-form-group">
            <label htmlFor="ct-cardholder-name">Nome no cartão</label>
            <input
              id="ct-cardholder-name"
              className={`ct-input ${fieldErrors.cardholderName ? 'ct-input--error' : ''}`}
              type="text"
              placeholder="Nome como no cartão"
              value={cardholderName}
              onChange={e => setCardholderName(e.target.value.toUpperCase())}
              onFocus={e => { const len = e.target.value.length; e.target.setSelectionRange(len, len); }}
              onBlur={() => validateField('cardholderName', cardholderName)}
              aria-invalid={!!fieldErrors.cardholderName}
              aria-describedby={fieldErrors.cardholderName ? 'ct-cardholder-name-error' : undefined}
              autoComplete="cc-name"
              disabled={!isSdkLoaded}
            />
            {fieldErrors.cardholderName && (
              <span id="ct-cardholder-name-error" className="ct-field-error" role="alert">{fieldErrors.cardholderName}</span>
            )}
          </div>
          <div className="ct-form-group">
            <label htmlFor="ct-card-cpf">CPF do titular</label>
            <input
              id="ct-card-cpf"
              className={`ct-input ${fieldErrors.cardCpf ? 'ct-input--error' : ''}`}
              type="text"
              inputMode="numeric"
              placeholder="000.000.000-00"
              maxLength={14}
              value={cardCpf}
              onChange={e => {
                const d = e.target.value.replace(/\D/g, '').slice(0, 11);
                setCardCpf(d.replace(/(\d{3})(\d{3})(\d{3})(\d{2})/, '$1.$2.$3-$4')
                            .replace(/(\d{3})(\d{3})(\d{3})/, '$1.$2.$3')
                            .replace(/(\d{3})(\d{3})/, '$1.$2')
                            .replace(/(\d{3})/, '$1'));
              }}
              onFocus={e => { const len = e.target.value.length; e.target.setSelectionRange(len, len); }}
              onBlur={() => validateField('cardCpf', cardCpf)}
              aria-invalid={!!fieldErrors.cardCpf}
              aria-describedby={fieldErrors.cardCpf ? 'ct-card-cpf-error' : undefined}
              autoComplete="off"
              disabled={!isSdkLoaded}
            />
            {fieldErrors.cardCpf && (
              <span id="ct-card-cpf-error" className="ct-field-error" role="alert">{fieldErrors.cardCpf}</span>
            )}
          </div>
          {cardType === 'credit' && (
            <InstallmentSelector
              options={installmentOptions}
              selected={selectedInstallments}
              onChange={setSelectedInstallments}
              loading={loadingInstallments}
              disabled={!isSdkLoaded}
            />
          )}
          <CheckoutProcessorBadge />
        </div>
      )}

      {/* ── Pix ── */}
      {activeTab === 'pix' && (
        <div className="ct-payment__pix-form">
          <p className="ct-payment__pix-info">
            Após confirmar, você receberá um QR Code para pagar com Pix. A confirmação é automática.
          </p>
          <div className="ct-form-group">
            <label htmlFor="ct-payer-cpf-pix">CPF</label>
            <input
              id="ct-payer-cpf-pix"
              className={`ct-input ${fieldErrors.payerCpf ? 'ct-input--error' : ''}`}
              type="text"
              placeholder="000.000.000-00"
              value={payerCpf}
              onChange={e => setPayerCpf(e.target.value)}
              onFocus={e => { const len = e.target.value.length; e.target.setSelectionRange(len, len); }}
              onBlur={() => validateField('payerCpf', payerCpf)}
              aria-invalid={!!fieldErrors.payerCpf}
              aria-describedby={fieldErrors.payerCpf ? 'ct-payer-cpf-pix-error' : undefined}
              autoComplete="off"
              maxLength={14}
            />
            {fieldErrors.payerCpf && (
              <span id="ct-payer-cpf-pix-error" className="ct-field-error" role="alert">{fieldErrors.payerCpf}</span>
            )}
          </div>
        </div>
      )}

      {/* Observações */}
      <div className="ct-payment__notes">
        <label htmlFor="ct-customer-notes">Observações (opcional)</label>
        <textarea
          id="ct-customer-notes"
          className="ct-textarea"
          value={customerNotes}
          onChange={e => setCustomerNotes(e.target.value)}
          placeholder="Instruções especiais para o pedido..."
          rows={3}
          maxLength={500}
          autoComplete="off"
        />
      </div>

      {/* Trust badges */}
      <CheckoutTrustBadges />

      {/* CTA */}
      <button
        className={`ct-payment__cta${isLoading ? ' ct-payment__cta--loading' : ''}`}
        disabled={isLoading || !canPay}
        onClick={activeTab === 'credit_card' ? handleCardPayment : handlePixPayment}
        data-cta-id="checkout-confirm"
      >
        {isLoading ? (
          <><span className="spinner" /> {loadingMessage}</>
        ) : (
          <>Finalizar Compra · {formatCurrency(total)}</>
        )}
      </button>

      {threeDsInfo && (
        <ThreeDsChallengeModal
          challengeUrl={threeDsInfo.external_resource_url}
          onComplete={handleChallengeComplete}
          onTimeout={handleChallengeTimeout}
        />
      )}
    </div>
  );
};
