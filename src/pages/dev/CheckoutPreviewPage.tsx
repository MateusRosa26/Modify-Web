// src/pages/dev/CheckoutPreviewPage.tsx
// Preview page for testing checkout responsiveness without making a real purchase
import React, { useState } from 'react';
import { FiLock, FiShield, FiRefreshCw } from 'react-icons/fi';
import { formatCurrency } from '@utils/formatters';
import { CardBrandDisplay, detectBrandFromBin, type CardBrand } from '@components/checkout/CardBrandIcon';
import '@components/checkout/CheckoutPaymentStepV2.css';
import s from '@pages/checkout/CheckoutPage.module.css';
import sIndicator from '@components/checkout/CheckoutStepIndicator.module.css';
import sSummary from '@components/checkout/CheckoutOrderSummary.module.css';

type PaymentTab = 'credit_card' | 'pix';
type PreviewScreen = 'form' | 'success' | 'pending_pix' | 'pending_card' | 'rejected';

const MOCK = {
  subtotal: 589.0,
  shipping: 18.90,
  discount: 0,
  get total() { return this.subtotal + this.shipping - this.discount; },
};

const MOCK_INSTALLMENTS = [
  { value: 1, label: '1x de R$ 607,90 sem juros' },
  { value: 2, label: '2x de R$ 303,95 sem juros' },
  { value: 3, label: '3x de R$ 202,63 sem juros' },
  { value: 6, label: '6x de R$ 107,15 (total R$ 642,90)' },
  { value: 10, label: '10x de R$ 68,29 (total R$ 682,90)' },
  { value: 12, label: '12x de R$ 58,99 (total R$ 707,88)' },
];

const SCREENS: { key: PreviewScreen; label: string }[] = [
  { key: 'form', label: 'Formulario' },
  { key: 'success', label: 'Sucesso' },
  { key: 'pending_pix', label: 'Pix' },
  { key: 'pending_card', label: 'Em Analise' },
  { key: 'rejected', label: 'Recusado' },
];

// Mock step indicator
const StepIndicatorPreview: React.FC<{ step: 1 | 2 }> = ({ step }) => (
  <div className={sIndicator['checkout-step-indicator']}>
    <div className={sIndicator['step-indicator-container']}>
      {[1, 2].map((n, i) => (
        <React.Fragment key={n}>
          <div className={sIndicator['step-item']}>
            <div className={`${sIndicator['step-circle']} ${n === step ? sIndicator.active : ''} ${n < step ? sIndicator.completed : ''}`}>
              {n < step ? (
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><polyline points="20 6 9 17 4 12" /></svg>
              ) : <span>{n}</span>}
            </div>
            <div className={`${sIndicator['step-label']} ${n === step ? sIndicator.active : ''}`}>
              {n === 1 ? 'Revisao e Informacoes' : 'Pagamento'}
            </div>
          </div>
          {i === 0 && <div className={`${sIndicator['step-connector']} ${step > 1 ? sIndicator.completed : ''}`} />}
        </React.Fragment>
      ))}
    </div>
  </div>
);

// Mock order summary
const OrderSummaryPreview: React.FC = () => (
  <div className={sSummary['checkout-order-summary']}>
    <h3 className={sSummary['summary-title']}>Resumo do Pedido</h3>
    <div className={sSummary['summary-items']}>
      <div className={sSummary['summary-item']}><span>Itens (1)</span><span>{formatCurrency(MOCK.subtotal)}</span></div>
      <div className={sSummary['summary-item']}><span>Frete</span><span>{formatCurrency(MOCK.shipping)}</span></div>
    </div>
    <div className={sSummary['summary-divider']} />
    <div className={sSummary['summary-total']}>
      <span className={sSummary['total-label']}>Total</span>
      <span className={sSummary['total-value']}>{formatCurrency(MOCK.total)}</span>
    </div>
  </div>
);

// Trust badges preview (same as real component)
const TrustBadgesPreview: React.FC = () => (
  <div className="ct-trust" role="complementary">
    <div className="ct-trust__item"><FiLock size={16} /><span>Pagamento seguro</span></div>
    <div className="ct-trust__item"><FiShield size={16} /><span>Dados criptografados</span></div>
    <div className="ct-trust__item"><FiRefreshCw size={16} /><span>Troca em ate 7 dias</span></div>
  </div>
);

// Payment form preview with ALL new features
const PaymentFormPreview: React.FC = () => {
  const [activeTab, setActiveTab] = useState<PaymentTab>('credit_card');
  const [cardType, setCardType] = useState<'credit' | 'debit'>('credit');
  const [cardNumber, setCardNumber] = useState('');
  const [detectedBrand, setDetectedBrand] = useState<CardBrand>('unknown');
  const [selectedInstallment, setSelectedInstallment] = useState(1);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});

  const handleCardNumberChange = (value: string) => {
    const digits = value.replace(/\D/g, '').slice(0, 16);
    setCardNumber(digits.replace(/(.{4})/g, '$1 ').trim());
    setDetectedBrand(detectBrandFromBin(digits));
  };

  const simulateBlurError = (field: string) => {
    setFieldErrors(prev => ({ ...prev, [field]: 'Campo obrigatorio para preview' }));
    setTimeout(() => setFieldErrors(prev => { const n = { ...prev }; delete n[field]; return n; }), 3000);
  };

  return (
    <div className="ct-payment">
      <div className="ct-payment__header">
        <h2>Pagamento</h2>
        <p>Total: <strong>{formatCurrency(MOCK.total)}</strong></p>
      </div>

      <div className="ct-payment__tabs">
        {(['credit_card', 'pix'] as PaymentTab[]).map(tab => (
          <button
            key={tab}
            className={`ct-payment__tab ${activeTab === tab ? 'ct-payment__tab--active' : ''}`}
            onClick={() => setActiveTab(tab)}
          >
            {tab === 'credit_card' ? 'Cartao' : 'Pix'}
          </button>
        ))}
      </div>

      {activeTab === 'credit_card' && (
        <div className="ct-payment__card-form">
          <div className="ct-card-type">
            <button type="button" className={`ct-card-type__btn ${cardType === 'credit' ? 'ct-card-type__btn--active' : ''}`} onClick={() => setCardType('credit')}>Credito</button>
            <button type="button" className={`ct-card-type__btn ${cardType === 'debit' ? 'ct-card-type__btn--active' : ''}`} onClick={() => setCardType('debit')}>Debito</button>
          </div>

          {/* Card number with brand detection */}
          <div className="ct-form-group">
            <label>Numero do cartao</label>
            <input
              className={`ct-input ${fieldErrors.cardNumber ? 'ct-input--error' : ''}`}
              type="text"
              inputMode="numeric"
              placeholder="0000 0000 0000 0000"
              maxLength={19}
              autoComplete="cc-number"
              value={cardNumber}
              onChange={e => handleCardNumberChange(e.target.value)}
              onBlur={() => { if (cardNumber && cardNumber.replace(/\s/g, '').length < 13) setFieldErrors(p => ({ ...p, cardNumber: 'Numero incompleto' })); else setFieldErrors(p => { const n = { ...p }; delete n.cardNumber; return n; }); }}
              aria-invalid={!!fieldErrors.cardNumber}
            />
            {fieldErrors.cardNumber && <span className="ct-field-error" role="alert">{fieldErrors.cardNumber}</span>}
            <CardBrandDisplay detectedBrand={detectedBrand} />
          </div>

          <div className="ct-form-row">
            <div className="ct-form-group">
              <label>Validade</label>
              <input className="ct-input" type="text" inputMode="numeric" placeholder="MM/AA" maxLength={5} autoComplete="cc-exp" onBlur={() => simulateBlurError('expiry')} />
              {fieldErrors.expiry && <span className="ct-field-error" role="alert">{fieldErrors.expiry}</span>}
            </div>
            <div className="ct-form-group">
              <label>CVV</label>
              <input className="ct-input" type="text" inputMode="numeric" placeholder="123" maxLength={4} autoComplete="cc-csc" />
            </div>
          </div>

          <div className="ct-form-group">
            <label>Nome no cartao</label>
            <input className="ct-input" type="text" placeholder="Nome como no cartao" autoComplete="cc-name" />
          </div>

          <div className="ct-form-group">
            <label>CPF do titular</label>
            <input className="ct-input" type="text" inputMode="numeric" placeholder="000.000.000-00" maxLength={14} autoComplete="off" />
          </div>

          {/* Installment selector (mock) */}
          {cardType === 'credit' && (
            <div className="ct-form-group">
              <label>Parcelas</label>
              <select
                className="ct-input ct-select"
                value={selectedInstallment}
                onChange={e => setSelectedInstallment(Number(e.target.value))}
              >
                {MOCK_INSTALLMENTS.map(opt => (
                  <option key={opt.value} value={opt.value}>{opt.label}</option>
                ))}
              </select>
            </div>
          )}

          <p className="ct-payment__security">
            <FiLock size={12} style={{ display: 'inline', verticalAlign: 'middle', marginRight: 4 }} />
            Processado pelo Mercado Pago · PCI DSS
          </p>
        </div>
      )}

      {activeTab === 'pix' && (
        <div className="ct-payment__pix-form">
          <p className="ct-payment__pix-info">Apos confirmar, voce recebera um QR Code para pagar com Pix. A confirmacao e automatica.</p>
          <div className="ct-form-group">
            <label>CPF</label>
            <input className="ct-input" type="text" placeholder="000.000.000-00" maxLength={14} autoComplete="off" />
          </div>
        </div>
      )}

      <div className="ct-payment__notes">
        <label>Observacoes (opcional)</label>
        <textarea className="ct-textarea" placeholder="Instrucoes especiais para o pedido..." rows={3} maxLength={500} autoComplete="off" />
      </div>

      <TrustBadgesPreview />

      <div className="ct-payment__navigation">
        <button className="btn-secondary">Voltar</button>
        <button className="btn-primary btn-payment">
          {activeTab === 'credit_card' ? 'Pagar com Cartao' : 'Gerar Pix'} · {formatCurrency(MOCK.total)}
        </button>
      </div>
    </div>
  );
};

// Result screens preview with all new features
const ResultPreview: React.FC<{ screen: PreviewScreen }> = ({ screen }) => (
  <div className="ct-result">
    {screen === 'success' && (
      <div className="ct-result__card ct-result__card--success">
        <div className="ct-result__icon-wrap ct-result__icon-wrap--success">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><polyline points="20 6 9 17 4 12" /></svg>
        </div>
        <h2 className="ct-result__title">Pedido Confirmado!</h2>
        <p className="ct-result__order-number">Pedido #MDF-2026-0847</p>
        <p className="ct-result__desc">Seu pagamento foi aprovado. Voce recebera a confirmacao por e-mail em breve.</p>
        <div className="ct-result__summary">
          <span className="ct-result__summary-label">Total pago</span>
          <span className="ct-result__summary-value">{formatCurrency(MOCK.total)}</span>
        </div>
        <button className="ct-result__btn ct-result__btn--primary">Ver Meu Pedido</button>
      </div>
    )}

    {screen === 'pending_pix' && (
      <div className="ct-result__card ct-result__card--pix">
        <div className="ct-result__icon-wrap ct-result__icon-wrap--pix">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <rect x="3" y="3" width="7" height="7"/><rect x="14" y="3" width="7" height="7"/>
            <rect x="3" y="14" width="7" height="7"/><rect x="14" y="14" width="3" height="3"/>
          </svg>
        </div>
        <h2 className="ct-result__title">Pague com Pix</h2>

        {/* Countdown timer */}
        <div className="ct-pix-countdown">Expira em 58:42</div>

        <p className="ct-result__desc">Escaneie o QR Code ou copie o codigo abaixo.</p>
        <div style={{ width: 200, height: 200, background: '#f0f0f0', border: '1px solid #e2e8f0', borderRadius: 8, display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#999', fontSize: '0.75rem' }}>
          QR Code Preview
        </div>
        <div className="ct-result__copy-box">
          <code className="ct-result__code">00020126580014br.gov.bcb.pix0136a1b2c3d4-e5f6-7890-abcd-ef1234567890520400005303986540607.905802BR5925MODIFY MARKETPLACE LTDA6009SAO PAULO62070503***6304ABCD</code>
          <button className="ct-result__btn ct-result__btn--secondary">Copiar codigo Pix</button>
        </div>

        {/* Polling status */}
        <div className="ct-pix-status">
          <span className="ct-pix-status__dot" />
          Aguardando confirmacao do pagamento...
        </div>

        <button className="ct-result__btn ct-result__btn--ghost">Meus Pedidos</button>
      </div>
    )}

    {screen === 'pending_card' && (
      <div className="ct-result__card ct-result__card--pending">
        <div className="ct-result__icon-wrap ct-result__icon-wrap--pending">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/>
          </svg>
        </div>
        <h2 className="ct-result__title">Pagamento em Analise</h2>
        <p className="ct-result__order-number">Pedido #MDF-2026-0847</p>
        <p className="ct-result__desc">Seu pagamento esta sendo processado. Voce recebera a confirmacao por e-mail assim que for aprovado.</p>
        <button className="ct-result__btn ct-result__btn--primary">Acompanhar Pedido</button>
      </div>
    )}

    {screen === 'rejected' && (
      <div className="ct-result__card ct-result__card--rejected">
        <div className="ct-result__icon-wrap ct-result__icon-wrap--rejected">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
            <line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/>
          </svg>
        </div>
        <h2 className="ct-result__title">Pagamento Recusado</h2>
        <p className="ct-result__desc">Saldo insuficiente no cartao. Verifique seu limite ou tente outro cartao.</p>

        {/* Pix suggestion (shown after 2+ failures) */}
        <div className="ct-pix-suggestion">
          <p>Pague com Pix para aprovacao imediata!</p>
          <button className="ct-result__btn ct-result__btn--primary">Pagar com Pix</button>
        </div>

        <button className="ct-result__btn ct-result__btn--primary">Tentar Novamente</button>
        <button className="ct-result__btn ct-result__btn--ghost">Ver Meus Pedidos</button>
      </div>
    )}
  </div>
);

// Error state preview
const ErrorPreview: React.FC = () => (
  <div className="ct-payment__error">
    Erro ao processar pagamento: Failed to create payment preference
  </div>
);

export const CheckoutPreviewPage: React.FC = () => {
  const [activeScreen, setActiveScreen] = useState<PreviewScreen>('form');
  const [showError, setShowError] = useState(false);
  const [step, setStep] = useState<1 | 2>(2);
  const [showPixWarning, setShowPixWarning] = useState(false);
  const [showPixCritical, setShowPixCritical] = useState(false);

  return (
    <div style={{ minHeight: '100vh', background: '#f0f2f5' }}>
      {/* Toolbar */}
      <div style={{
        position: 'sticky', top: 0, zIndex: 100,
        background: '#1a1a2e', color: '#fff',
        padding: '0.75rem 1rem',
        display: 'flex', flexDirection: 'column', gap: '0.5rem',
      }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '0.5rem' }}>
          <span style={{ fontWeight: 600, fontSize: '0.875rem' }}>Preview: Checkout Transparente Pro</span>
          <div style={{ display: 'flex', gap: '0.5rem', alignItems: 'center', flexWrap: 'wrap' }}>
            <label style={{ fontSize: '0.75rem', display: 'flex', alignItems: 'center', gap: '0.25rem' }}>
              <input type="checkbox" checked={showError} onChange={e => setShowError(e.target.checked)} />
              Erro
            </label>
            {activeScreen === 'pending_pix' && (
              <>
                <label style={{ fontSize: '0.75rem', display: 'flex', alignItems: 'center', gap: '0.25rem' }}>
                  <input type="checkbox" checked={showPixWarning} onChange={e => { setShowPixWarning(e.target.checked); setShowPixCritical(false); }} />
                  Pix 5min
                </label>
                <label style={{ fontSize: '0.75rem', display: 'flex', alignItems: 'center', gap: '0.25rem' }}>
                  <input type="checkbox" checked={showPixCritical} onChange={e => { setShowPixCritical(e.target.checked); setShowPixWarning(false); }} />
                  Pix 1min
                </label>
              </>
            )}
            <button
              onClick={() => setStep(step === 1 ? 2 : 1)}
              style={{ fontSize: '0.75rem', padding: '0.25rem 0.5rem', borderRadius: 4, border: '1px solid #555', background: '#2a2a4a', color: '#fff', cursor: 'pointer' }}
            >
              Step: {step}
            </button>
          </div>
        </div>
        <div style={{ display: 'flex', gap: '0.375rem', flexWrap: 'wrap' }}>
          {SCREENS.map(({ key, label }) => (
            <button
              key={key}
              onClick={() => setActiveScreen(key)}
              style={{
                padding: '0.25rem 0.625rem',
                borderRadius: 4,
                border: 'none',
                fontSize: '0.75rem',
                fontWeight: activeScreen === key ? 600 : 400,
                background: activeScreen === key ? '#e6a57e' : '#333',
                color: '#fff',
                cursor: 'pointer',
              }}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      {/* Checkout layout */}
      <div className={s['checkout-page']}>
        <div className={s['checkout-container']}>
          <div className={s['checkout-header']}>
            <button className={s['btn-cancel-checkout']}>
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <line x1="18" y1="6" x2="6" y2="18" /><line x1="6" y1="6" x2="18" y2="18" />
              </svg>
              Cancelar
            </button>
            <h1 className={s['checkout-title']}>Finalizar Compra</h1>
          </div>

          <StepIndicatorPreview step={step} />

          <div className={s['checkout-content']}>
            <div className={s['checkout-main']}>
              {showError && <ErrorPreview />}
              {activeScreen === 'form' ? (
                <PaymentFormPreview />
              ) : activeScreen === 'pending_pix' ? (
                <div className="ct-result">
                  <div className="ct-result__card ct-result__card--pix">
                    <div className="ct-result__icon-wrap ct-result__icon-wrap--pix">
                      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                        <rect x="3" y="3" width="7" height="7"/><rect x="14" y="3" width="7" height="7"/>
                        <rect x="3" y="14" width="7" height="7"/><rect x="14" y="14" width="3" height="3"/>
                      </svg>
                    </div>
                    <h2 className="ct-result__title">Pague com Pix</h2>
                    <div className={`ct-pix-countdown ${showPixWarning ? 'ct-pix-countdown--warning' : ''} ${showPixCritical ? 'ct-pix-countdown--critical' : ''}`}>
                      {showPixCritical ? 'Expira em 00:47' : showPixWarning ? 'Expira em 04:12' : 'Expira em 58:42'}
                    </div>
                    <p className="ct-result__desc">Escaneie o QR Code ou copie o codigo abaixo.</p>
                    <div style={{ width: 200, height: 200, background: '#f0f0f0', border: '1px solid #e2e8f0', borderRadius: 8, display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#999', fontSize: '0.75rem' }}>QR Code Preview</div>
                    <div className="ct-result__copy-box">
                      <code className="ct-result__code">00020126580014br.gov.bcb.pix0136a1b2c3d4-e5f6-7890-abcd-ef12345678905204000053039865406607.905802BR5925MODIFY MARKETPLACE LTDA6009SAO PAULO62070503***6304ABCD</code>
                      <button className="ct-result__btn ct-result__btn--secondary">Copiar codigo Pix</button>
                    </div>
                    <div className="ct-pix-status"><span className="ct-pix-status__dot" />Aguardando confirmacao do pagamento...</div>
                    <button className="ct-result__btn ct-result__btn--ghost">Meus Pedidos</button>
                  </div>
                </div>
              ) : (
                <ResultPreview screen={activeScreen} />
              )}
            </div>
            <div className={s['checkout-sidebar']}>
              <OrderSummaryPreview />
            </div>
          </div>
        </div>
      </div>

      {/* Mobile sticky total */}
      <div className="ct-mobile-sticky">
        <div className="ct-mobile-sticky__total">
          <span className="ct-mobile-sticky__label">Total</span>
          <span className="ct-mobile-sticky__value">{formatCurrency(MOCK.total)}</span>
        </div>
      </div>
    </div>
  );
};
