// src/components/checkout/CheckoutPaymentStepV2.tsx
import React, { useState, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { useCart } from '@contexts/CartContext';
import { useCheckoutContext } from '@contexts/CheckoutContext';
import { useCheckout } from '@hooks/checkout';
import { useCreateOrder } from '@hooks/checkout/useCreateOrder';
import { useTransparentPayment, type TransparentPaymentResult } from '@hooks/checkout/useTransparentPayment';
import { useCanTrackMetaPixel } from '@hooks/analytics/use-can-track-meta-pixel';
import { useAuthSupabase } from '@hooks/auth/use-auth-supabase';
import { trackMetaPixelEvent } from '@utils/meta-pixel';
import { formatCurrency } from '@utils/formatters';
import './CheckoutPaymentStepV2.css';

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
    cardFormRef,
    initCardForm,
    destroyCardForm,
    processCardPayment,
    processPixPayment,
    processBoletoPayment,
    pendingCardData,
    isProcessing,
    error: paymentError,
  } = useTransparentPayment();

  const [activeTab, setActiveTab] = useState<PaymentTab>('credit_card');
  const [customerNotes, setCustomerNotes] = useState('');
  const [paymentResult, setPaymentResult] = useState<PaymentResult | null>(null);
  const [formError, setFormError] = useState<string | null>(null);

  // Dados do pagador para Pix/Boleto
  const [payerCpf, setPayerCpf] = useState('');
  const [payerFirstName, setPayerFirstName] = useState('');
  const [payerLastName, setPayerLastName] = useState('');

  // Controle: pedido criado antes de processar pagamento
  const [createdOrderId, setCreatedOrderId] = useState<string | null>(null);
  const [isPreparingOrder, setIsPreparingOrder] = useState(false);

  const subtotal = totalPrice;
  const total = subtotal + state.shippingCost - state.discountAmount;

  // Ref para acessar o total atual sem re-triggerar o efeito do CardForm (M-4)
  const totalRef = useRef(total);
  totalRef.current = total;

  // Inicializar CardForm apenas quando SDK carrega ou tab muda (não a cada mudança de total) (M-4)
  useEffect(() => {
    if (isSdkLoaded && activeTab === 'credit_card') {
      // Aguardar DOM renderizar os inputs
      const timer = setTimeout(() => initCardForm(totalRef.current), 300);
      return () => clearTimeout(timer);
    }
    if (activeTab !== 'credit_card') {
      destroyCardForm();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isSdkLoaded, activeTab]);

  // Cleanup ao desmontar
  useEffect(() => {
    return () => destroyCardForm();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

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
        couponCode: state.couponCode,
        discountAmount: state.discountAmount,
        customerNotes,
      });
      setCreatedOrderId(order.id);
      return order.id;
    } finally {
      setIsPreparingOrder(false);
    }
  };

  // H-5: usa `total` calculado uma única vez, evitando drift com Meta Pixel
  const handleSuccess = (result: TransparentPaymentResult) => {
    trackMetaPixelEvent(canTrackMetaPixel, 'Purchase', {
      order_id: result.order_id,
      value: total,
      currency: 'BRL',
      content_ids: cartItems.map(i => i.productId),
      num_items: cartItems.reduce((s, i) => s + i.quantity, 0),
    });
    cartItems.forEach(item => removeFromCart(item.id));
    setCheckoutScope(null);
  };

  // Handler: cartão de crédito
  const handleCardPayment = async () => {
    if (!user?.email) {
      // M-6: feedback explícito se sessão expirou
      setFormError('Sua sessão expirou. Faça login novamente.');
      return;
    }
    setFormError(null);

    // H-4: dispatch do submit, aguarda token, usa dados direto do ref (sem duplo clique)
    let cardData = pendingCardData;
    if (!cardData) {
      const form = document.getElementById('mp-card-form') as HTMLFormElement;
      if (!form) {
        setFormError('Formulário de cartão não encontrado. Recarregue a página.');
        return;
      }
      form.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
      await new Promise(r => setTimeout(r, 700));
      cardData = cardFormRef.current?.getCardFormData() ?? null;
      if (!cardData?.token) {
        setFormError('Verifique os dados do cartão e tente novamente.');
        return;
      }
    }

    try {
      const orderId = await prepareOrder();
      // passa cardData diretamente — elimina dependência do estado async (H-4)
      const result = await processCardPayment({ orderId, payerEmail: user.email, cardDataOverride: cardData });

      if (result.status === 'approved') {
        handleSuccess(result);
        setPaymentResult({ type: 'success', data: result });
      } else if (result.status === 'rejected') {
        // C-3: NÃO resetar createdOrderId — pedido existente reutilizado no retry
        setPaymentResult({ type: 'rejected', data: result });
      } else {
        // C-4: status in_process/pending de cartão tem sua própria tela
        setPaymentResult({ type: 'pending_card', data: result });
      }
    } catch (err) {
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
      setFormError(err instanceof Error ? err.message : 'Erro ao gerar boleto');
    }
  };

  const isLoading = isCreatingOrder || isProcessing || isPreparingOrder;
  // M-5: checar também carrinho não vazio e total > 0
  const canPay = !!state.selectedAddressId && !!state.selectedShippingId && cartItems.length > 0 && total > 0;

  // ── Tela de resultado ──────────────────────────────────────────────────────
  if (paymentResult) {
    return (
      <div className="ct-result">
        {paymentResult.type === 'success' && (
          <div className="ct-result__success">
            <span className="ct-result__icon">✅</span>
            <h2>Pedido Confirmado!</h2>
            <p>Seu pagamento foi aprovado. Em breve você receberá a confirmação por e-mail.</p>
            <button className="btn-primary" onClick={() => navigate(`/user/orders/${paymentResult.data.order_id}`)}>
              Ver Detalhes do Pedido
            </button>
          </div>
        )}

        {paymentResult.type === 'pending_pix' && (
          <div className="ct-result__pix">
            <span className="ct-result__icon">📱</span>
            <h2>Pague com Pix</h2>
            <p>Escaneie o QR Code ou copie o código abaixo. O pedido será confirmado automaticamente após o pagamento.</p>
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
                <button
                  className="btn-secondary"
                  onClick={() => navigator.clipboard.writeText(paymentResult.data.qr_code!)}
                >
                  Copiar código Pix
                </button>
              </div>
            )}
            <p className="ct-result__hint">⏰ O Pix expira em 30 minutos.</p>
            <button className="btn-text" onClick={() => navigate('/user/orders')}>
              Meus Pedidos
            </button>
          </div>
        )}

        {paymentResult.type === 'pending_boleto' && (
          <div className="ct-result__boleto">
            <span className="ct-result__icon">📄</span>
            <h2>Boleto Gerado</h2>
            <p>Seu boleto está pronto. O prazo de vencimento é de 3 dias úteis.</p>
            {paymentResult.data.ticket_url && (
              <a href={paymentResult.data.ticket_url} target="_blank" rel="noopener noreferrer" className="btn-primary">
                Abrir Boleto
              </a>
            )}
            {paymentResult.data.barcode && (
              <div className="ct-result__copy-box">
                <code className="ct-result__code">{paymentResult.data.barcode}</code>
                <button
                  className="btn-secondary"
                  onClick={() => navigator.clipboard.writeText(paymentResult.data.barcode!)}
                >
                  Copiar código de barras
                </button>
              </div>
            )}
            <button className="btn-text" onClick={() => navigate('/user/orders')}>
              Meus Pedidos
            </button>
          </div>
        )}

        {/* C-4: cartão em análise antifraude/3DS — tela separada do boleto */}
        {paymentResult.type === 'pending_card' && (
          <div className="ct-result__pix">
            <span className="ct-result__icon">⏳</span>
            <h2>Pagamento em Análise</h2>
            <p>Seu pagamento está sendo processado. Você receberá a confirmação por e-mail em breve.</p>
            <button className="btn-primary" onClick={() => navigate(`/user/orders/${paymentResult.data.order_id}`)}>
              Ver Status do Pedido
            </button>
          </div>
        )}

        {paymentResult.type === 'rejected' && (
          <div className="ct-result__rejected">
            <span className="ct-result__icon">❌</span>
            <h2>Pagamento Recusado</h2>
            <p>
              {paymentResult.data.status_detail === 'cc_rejected_insufficient_amount'
                ? 'Saldo insuficiente no cartão.'
                : paymentResult.data.status_detail === 'cc_rejected_bad_filled_card_number'
                ? 'Número do cartão inválido.'
                : 'Seu pagamento foi recusado. Verifique os dados ou tente outro cartão.'}
            </p>
            {/* C-3: NÃO resetar createdOrderId — reutiliza o pedido existente no retry */}
            <button className="btn-primary" onClick={() => setPaymentResult(null)}>
              Tentar Novamente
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
          <form id="mp-card-form" style={{ visibility: isSdkLoaded ? 'visible' : 'hidden', position: 'relative' }}>
            {!isSdkLoaded && (
              <div style={{ position: 'absolute', inset: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', visibility: 'visible' }}>
                <p className="ct-payment__loading">Carregando formulário seguro...</p>
              </div>
            )}
            {/* cardNumber, expirationDate, securityCode → <div>: SDK injeta iframe PCI */}
            <div className="ct-form-group">
              <label htmlFor="mp-card-number">Número do cartão</label>
              <div id="mp-card-number" className="ct-mp-input" />
            </div>
            <div className="ct-form-row">
              <div className="ct-form-group">
                <label htmlFor="mp-expiration-date">Validade</label>
                <div id="mp-expiration-date" className="ct-mp-input" />
              </div>
              <div className="ct-form-group">
                <label htmlFor="mp-security-code">CVV</label>
                <div id="mp-security-code" className="ct-mp-input" />
              </div>
            </div>
            {/* cardholderName, identificationNumber → <input>: SDK lê valor diretamente */}
            <div className="ct-form-group">
              <label htmlFor="mp-cardholder-name">Nome no cartão</label>
              <input id="mp-cardholder-name" className="ct-input" type="text" placeholder="Nome como no cartão" />
            </div>
            <div className="ct-form-group">
              <label htmlFor="mp-identification-number">CPF do titular</label>
              <input id="mp-identification-number" className="ct-input" type="text" placeholder="000.000.000-00" />
            </div>
            {/* Campos auxiliares: SDK precisa que estejam no DOM e acessíveis (display:none quebra o mount) */}
            <div className="ct-mp-hidden-fields">
              <select id="mp-issuer" />
              <select id="mp-installments" />
              <select id="mp-identification-type" />
              <input id="mp-cardholder-email" type="text" />
            </div>
          </form>
          <p className="ct-payment__security">🔒 Dados criptografados pelo Mercado Pago (PCI DSS)</p>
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
    </div>
  );
};
