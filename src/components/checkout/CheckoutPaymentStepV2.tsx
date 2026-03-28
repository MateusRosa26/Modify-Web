// src/components/checkout/CheckoutPaymentStepV2.tsx
import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { useCart } from '@contexts/CartContext';
import { useCheckoutContext } from '@contexts/CheckoutContext';
import { useCheckout } from '@hooks/checkout';
import { useCreateOrder } from '@hooks/checkout/useCreateOrder';
import { useTransparentPayment, type TransparentPaymentResult, type CardInputs } from '@hooks/checkout/useTransparentPayment';
import { useCanTrackMetaPixel } from '@hooks/analytics/use-can-track-meta-pixel';
import { useAuthSupabase } from '@hooks/auth/use-auth-supabase';
import { trackMetaPixelEvent } from '@utils/meta-pixel';
import { formatCurrency } from '@utils/formatters';
import { supabase } from '@lib/supabase';
import { ThreeDsChallengeModal } from './ThreeDsChallengeModal';
import './CheckoutPaymentStepV2.css';

const sleep = (ms: number) => new Promise(resolve => setTimeout(resolve, ms));

type PaymentTab = 'credit_card' | 'pix' | 'boleto';

interface PaymentResult {
  type: 'success' | 'pending_pix' | 'pending_boleto' | 'pending_card' | 'rejected';
  data: TransparentPaymentResult;
}

export const CheckoutPaymentStepV2: React.FC = () => {
  const { checkoutItems: cartItems, checkoutTotalPrice: totalPrice, removeFromCart, setCheckoutScope } = useCart();
  const { state } = useCheckoutContext();
  const { previousStep } = useCheckout();
  const { user } = useAuthSupabase();
  const canTrackMetaPixel = useCanTrackMetaPixel();
  const navigate = useNavigate();
  const { createOrder, isLoading: isCreatingOrder, error: orderError } = useCreateOrder();
  const {
    isSdkLoaded,
    processCardPayment,
    processPixPayment,
    processBoletoPayment,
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

  const [activeTab, setActiveTab] = useState<PaymentTab>('credit_card');
  const [customerNotes, setCustomerNotes] = useState('');
  const [paymentResult, setPaymentResult] = useState<PaymentResult | null>(null);
  const [formError, setFormError] = useState<string | null>(null);

  // Dados do pagador para Pix/Boleto
  const [payerCpf, setPayerCpf] = useState('');
  const [payerFirstName, setPayerFirstName] = useState('');
  const [payerLastName, setPayerLastName] = useState('');

  // Pré-preencher campos com dados do cadastro
  useEffect(() => {
    if (!userData) return;
    if (userData.cpf) {
      const d = userData.cpf.replace(/\D/g, '');
      const formatted = d.replace(/(\d{3})(\d{3})(\d{3})(\d{2})/, '$1.$2.$3-$4');
      if (!payerCpf) setPayerCpf(formatted);
      if (!cardCpf) setCardCpf(formatted);
    }
    if (userData.first_name && !payerFirstName) setPayerFirstName(userData.first_name);
    if (userData.last_name && !payerLastName) setPayerLastName(userData.last_name);
  }, [userData]);

  // Controle: pedido criado antes de processar pagamento
  const [createdOrderId, setCreatedOrderId] = useState<string | null>(null);
  const [isPreparingOrder, setIsPreparingOrder] = useState(false);
  const [threeDsInfo, setThreeDsInfo] = useState<{ external_resource_url: string } | null>(null);

  const subtotal = totalPrice;
  const total = subtotal + state.shippingCost - state.discountAmount;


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
        customerNotes,
      });
      setCreatedOrderId(order.id);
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
    navigate(`/user/orders/${orderId}`);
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
      const orderId = await prepareOrder();
      const result = await processCardPayment({ orderId, payerEmail: user.email, cardInputs: inputs });

      if (result.status === 'approved') {
        handleSuccess(result);
      } else if (result.status === 'rejected') {
        setPaymentResult({ type: 'rejected', data: result });
      } else if (result.status_detail === 'pending_challenge' && result.three_ds_info?.external_resource_url) {
        setThreeDsInfo(result.three_ds_info);
      } else {
        setPaymentResult({ type: 'pending_card', data: result });
      }
    } catch (err) {
      setCreatedOrderId(null); // reset so a new order is created on retry
      setFormError(err instanceof Error ? err.message : 'Erro ao processar pagamento');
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
      const orderId = await prepareOrder();
      const result = await processPixPayment({ orderId, payerEmail: user.email, payerCpf });
      setPaymentResult({ type: 'pending_pix', data: result });
    } catch (err) {
      setCreatedOrderId(null);
      setFormError(err instanceof Error ? err.message : 'Erro ao gerar Pix');
    }
  };

  // Handler: Boleto
  const handleBoletoPayment = async () => {
    if (!user?.email) {
      setFormError('Sua sessão expirou. Faça login novamente.');
      return;
    }
    if (!payerCpf || payerCpf.replace(/\D/g, '').length !== 11) {
      setFormError('CPF inválido.');
      return;
    }
    if (!payerFirstName || !payerLastName) {
      setFormError('Nome e sobrenome são obrigatórios para boleto.');
      return;
    }
    setFormError(null);
    try {
      const orderId = await prepareOrder();
      const result = await processBoletoPayment({
        orderId,
        payerEmail: user.email,
        payerCpf,
        payerFirstName,
        payerLastName,
      });
      setPaymentResult({ type: 'pending_boleto', data: result });
    } catch (err) {
      setCreatedOrderId(null);
      setFormError(err instanceof Error ? err.message : 'Erro ao gerar boleto');
    }
  };

  const handleChallengeComplete = async () => {
    setThreeDsInfo(null);
    if (!createdOrderId) return;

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

    // Fallback: webhook is slow, let order page reflect the final state
    setPaymentResult({ type: 'pending_card', data: { payment_id: 0, status: 'pending', order_id: createdOrderId } });
  };

  const handleChallengeTimeout = () => {
    setThreeDsInfo(null);
    setPaymentResult({ type: 'pending_card', data: { payment_id: 0, status: 'pending', order_id: createdOrderId ?? '' } });
  };

  const isLoading = isCreatingOrder || isProcessing || isPreparingOrder;
  // M-5: checar também carrinho não vazio e total > 0
  const canPay = !!state.selectedAddressId && !!state.selectedShippingId && cartItems.length > 0 && total > 0;

  // ── Tela de resultado ──────────────────────────────────────────────────────
  if (paymentResult) {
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

        {paymentResult.type === 'pending_pix' && (
          <div className="ct-result__card ct-result__card--pix">
            <div className="ct-result__icon-wrap ct-result__icon-wrap--pix">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <rect x="3" y="3" width="7" height="7"/><rect x="14" y="3" width="7" height="7"/>
                <rect x="3" y="14" width="7" height="7"/><rect x="14" y="14" width="3" height="3"/>
              </svg>
            </div>
            <h2 className="ct-result__title">Pague com Pix</h2>
            <p className="ct-result__desc">Escaneie o QR Code ou copie o código. O pedido é confirmado automaticamente após o pagamento.</p>
            {paymentResult.data.qr_code_base64 && (
              <img
                src={`data:image/png;base64,${paymentResult.data.qr_code_base64}`}
                alt="QR Code Pix"
                className="ct-result__qr"
              />
            )}
            {paymentResult.data.qr_code && (
              <div className="ct-result__copy-box">
                <code className="ct-result__code">{paymentResult.data.qr_code}</code>
                <button className="ct-result__btn ct-result__btn--secondary" onClick={() => navigator.clipboard.writeText(paymentResult.data.qr_code!)}>
                  Copiar código Pix
                </button>
              </div>
            )}
            <p className="ct-result__hint">O Pix expira em 1 hora.</p>
            <button className="ct-result__btn ct-result__btn--ghost" onClick={() => navigate('/user/orders')}>
              Meus Pedidos
            </button>
          </div>
        )}

        {paymentResult.type === 'pending_boleto' && (
          <div className="ct-result__card ct-result__card--boleto">
            <div className="ct-result__icon-wrap ct-result__icon-wrap--boleto">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/>
                <polyline points="14 2 14 8 20 8"/><line x1="8" y1="13" x2="16" y2="13"/><line x1="8" y1="17" x2="16" y2="17"/>
              </svg>
            </div>
            <h2 className="ct-result__title">Boleto Gerado</h2>
            <p className="ct-result__desc">Vencimento em 3 dias úteis. A confirmação pode levar até 2 dias úteis após o pagamento.</p>
            {paymentResult.data.ticket_url && (
              <a href={paymentResult.data.ticket_url} target="_blank" rel="noopener noreferrer" className="ct-result__btn ct-result__btn--primary">
                Abrir Boleto
              </a>
            )}
            {paymentResult.data.barcode && (
              <div className="ct-result__copy-box">
                <code className="ct-result__code">{paymentResult.data.barcode}</code>
                <button className="ct-result__btn ct-result__btn--secondary" onClick={() => navigator.clipboard.writeText(paymentResult.data.barcode!)}>
                  Copiar código de barras
                </button>
              </div>
            )}
            <button className="ct-result__btn ct-result__btn--ghost" onClick={() => navigate('/user/orders')}>
              Meus Pedidos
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
            <p className="ct-result__desc">Seu pagamento está sendo processado. Você receberá a confirmação por e-mail assim que for aprovado.</p>
            <button className="ct-result__btn ct-result__btn--primary" onClick={() => navigate(`/user/orders/${paymentResult.data.order_id}`)}>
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
              {paymentResult.data.status_detail === 'cc_rejected_insufficient_amount'
                ? 'Saldo insuficiente no cartão. Verifique seu limite ou tente outro cartão.'
                : paymentResult.data.status_detail === 'cc_rejected_bad_filled_card_number'
                ? 'Número do cartão inválido. Confira os dados e tente novamente.'
                : paymentResult.data.status_detail === 'cc_rejected_bad_filled_date'
                ? 'Data de validade incorreta. Confira os dados e tente novamente.'
                : paymentResult.data.status_detail === 'cc_rejected_bad_filled_security_code'
                ? 'CVV incorreto. Confira os dados e tente novamente.'
                : 'Seu pagamento foi recusado. Verifique os dados ou tente outro cartão.'}
            </p>
            <button className="ct-result__btn ct-result__btn--primary" onClick={() => { setPaymentResult(null); setCreatedOrderId(null); }}>
              Tentar Novamente
            </button>
            <button className="ct-result__btn ct-result__btn--ghost" onClick={() => navigate('/user/orders')}>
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
      <div className="ct-payment__header">
        <h2>Pagamento</h2>
        <p>Total: <strong>{formatCurrency(total)}</strong></p>
      </div>

      {/* Erros */}
      {(orderError || paymentError || formError) && (
        <div className="ct-payment__error">
          ❌ {orderError?.message || paymentError || formError}
        </div>
      )}

      {/* Tabs de método de pagamento */}
      <div className="ct-payment__tabs">
        {(['credit_card', 'pix', 'boleto'] as PaymentTab[]).map(tab => (
          <button
            key={tab}
            className={`ct-payment__tab ${activeTab === tab ? 'ct-payment__tab--active' : ''}`}
            onClick={() => handleTabChange(tab)}
            disabled={isLoading}
          >
            {tab === 'credit_card' ? '💳 Cartão' : tab === 'pix' ? '📱 Pix' : '📄 Boleto'}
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
              onClick={() => setCardType('debit')}
            >
              Débito
            </button>
          </div>
          <div className="ct-form-group">
            <label htmlFor="ct-card-number">Número do cartão</label>
            <input
              id="ct-card-number"
              className="ct-input"
              type="text"
              inputMode="numeric"
              placeholder="0000 0000 0000 0000"
              maxLength={19}
              value={cardNumber}
              onChange={e => {
                const digits = e.target.value.replace(/\D/g, '').slice(0, 16);
                setCardNumber(digits.replace(/(.{4})/g, '$1 ').trim());
              }}
              disabled={!isSdkLoaded}
            />
          </div>
          <div className="ct-form-row">
            <div className="ct-form-group">
              <label htmlFor="ct-expiry">Validade</label>
              <input
                id="ct-expiry"
                className="ct-input"
                type="text"
                inputMode="numeric"
                placeholder="MM/AA"
                maxLength={5}
                value={expiry}
                onChange={e => {
                  const digits = e.target.value.replace(/\D/g, '').slice(0, 4);
                  setExpiry(digits.length > 2 ? `${digits.slice(0, 2)}/${digits.slice(2)}` : digits);
                }}
                disabled={!isSdkLoaded}
              />
            </div>
            <div className="ct-form-group">
              <label htmlFor="ct-cvv">CVV</label>
              <input
                id="ct-cvv"
                className="ct-input"
                type="text"
                inputMode="numeric"
                placeholder="123"
                maxLength={4}
                value={cvv}
                onChange={e => setCvv(e.target.value.replace(/\D/g, '').slice(0, 4))}
                disabled={!isSdkLoaded}
              />
            </div>
          </div>
          <div className="ct-form-group">
            <label htmlFor="ct-cardholder-name">Nome no cartão</label>
            <input
              id="ct-cardholder-name"
              className="ct-input"
              type="text"
              placeholder="Nome como no cartão"
              value={cardholderName}
              onChange={e => setCardholderName(e.target.value.toUpperCase())}
              disabled={!isSdkLoaded}
            />
          </div>
          <div className="ct-form-group">
            <label htmlFor="ct-card-cpf">CPF do titular</label>
            <input
              id="ct-card-cpf"
              className="ct-input"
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
              disabled={!isSdkLoaded}
            />
          </div>
          <p className="ct-payment__security">🔒 Dados tokenizados pelo Mercado Pago (PCI DSS)</p>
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
              className="ct-input"
              type="text"
              placeholder="000.000.000-00"
              value={payerCpf}
              onChange={e => setPayerCpf(e.target.value)}
              maxLength={14}
            />
          </div>
        </div>
      )}

      {/* ── Boleto ── */}
      {activeTab === 'boleto' && (
        <div className="ct-payment__boleto-form">
          <p className="ct-payment__boleto-info">
            Boleto com vencimento em 3 dias úteis. A confirmação pode levar até 2 dias úteis após o pagamento.
          </p>
          <div className="ct-form-row">
            <div className="ct-form-group">
              <label htmlFor="ct-first-name">Nome</label>
              <input
                id="ct-first-name"
                className="ct-input"
                type="text"
                placeholder="Nome"
                value={payerFirstName}
                onChange={e => setPayerFirstName(e.target.value)}
              />
            </div>
            <div className="ct-form-group">
              <label htmlFor="ct-last-name">Sobrenome</label>
              <input
                id="ct-last-name"
                className="ct-input"
                type="text"
                placeholder="Sobrenome"
                value={payerLastName}
                onChange={e => setPayerLastName(e.target.value)}
              />
            </div>
          </div>
          <div className="ct-form-group">
            <label htmlFor="ct-payer-cpf-boleto">CPF</label>
            <input
              id="ct-payer-cpf-boleto"
              className="ct-input"
              type="text"
              placeholder="000.000.000-00"
              value={payerCpf}
              onChange={e => setPayerCpf(e.target.value)}
              maxLength={14}
            />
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
        />
      </div>

      {/* Navegação */}
      <div className="ct-payment__navigation">
        <button className="btn-secondary" onClick={previousStep} disabled={isLoading}>
          Voltar
        </button>
        <button
          className="btn-primary btn-payment"
          disabled={isLoading || !canPay}
          onClick={
            activeTab === 'credit_card' ? handleCardPayment
            : activeTab === 'pix' ? handlePixPayment
            : handleBoletoPayment
          }
        >
          {isLoading ? (
            <><span className="spinner" /> Processando...</>
          ) : (
            <>{activeTab === 'credit_card' ? 'Pagar com Cartão' : activeTab === 'pix' ? 'Gerar Pix' : 'Gerar Boleto'} · {formatCurrency(total)}</>
          )}
        </button>
      </div>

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
