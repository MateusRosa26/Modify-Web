// src/pages/dev/CheckoutPreviewPage.tsx
// Preview page for testing checkout responsiveness without making a real purchase
import React, { useState } from 'react';
import { formatCurrency } from '@utils/formatters';
import '@components/checkout/CheckoutPaymentStepV2.css';
import s from '@pages/checkout/CheckoutPage.module.css';
import sIndicator from '@components/checkout/CheckoutStepIndicator.module.css';
import sSummary from '@components/checkout/CheckoutOrderSummary.module.css';

type PaymentTab = 'credit_card' | 'pix' | 'boleto';
type PreviewScreen = 'form' | 'success' | 'pending_pix' | 'pending_boleto' | 'pending_card' | 'rejected';

const MOCK = {
  subtotal: 139.0,
  shipping: 11.44,
  discount: 0,
  get total() { return this.subtotal + this.shipping - this.discount; },
};

const SCREENS: { key: PreviewScreen; label: string }[] = [
  { key: 'form', label: 'Formulario' },
  { key: 'success', label: 'Sucesso' },
  { key: 'pending_pix', label: 'Pix' },
  { key: 'pending_boleto', label: 'Boleto' },
  { key: 'pending_card', label: 'Em Analise' },
  { key: 'rejected', label: 'Recusado' },
];

// Mock step indicator
const StepIndicatorPreview: React.FC<{ step: 1 | 2 }> = ({ step }) => (
  <div className={sIndicator['checkout-step-indicator']}>
    <div className={sIndicator['step-indicator-container']}>
      {[1, 2].map((s, i) => (
        <React.Fragment key={s}>
          <div className={sIndicator['step-item']}>
            <div className={`${sIndicator['step-circle']} ${s === step ? sIndicator.active : ''} ${s < step ? sIndicator.completed : ''}`}>
              {s < step ? (
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><polyline points="20 6 9 17 4 12" /></svg>
              ) : <span>{s}</span>}
            </div>
            <div className={`${sIndicator['step-label']} ${s === step ? sIndicator.active : ''}`}>
              {s === 1 ? 'Revisao e Informacoes' : 'Pagamento'}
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

// Payment form preview
const PaymentFormPreview: React.FC = () => {
  const [activeTab, setActiveTab] = useState<PaymentTab>('credit_card');
  const [cardType, setCardType] = useState<'credit' | 'debit'>('credit');

  return (
    <div className="ct-payment">
      <div className="ct-payment__header">
        <h2>Pagamento</h2>
        <p>Total: <strong>{formatCurrency(MOCK.total)}</strong></p>
      </div>

      <div className="ct-payment__tabs">
        {(['credit_card', 'pix', 'boleto'] as PaymentTab[]).map(tab => (
          <button
            key={tab}
            className={`ct-payment__tab ${activeTab === tab ? 'ct-payment__tab--active' : ''}`}
            onClick={() => setActiveTab(tab)}
          >
            {tab === 'credit_card' ? 'Cartao' : tab === 'pix' ? 'Pix' : 'Boleto'}
          </button>
        ))}
      </div>

      {activeTab === 'credit_card' && (
        <div className="ct-payment__card-form">
          <div className="ct-card-type">
            <button type="button" className={`ct-card-type__btn ${cardType === 'credit' ? 'ct-card-type__btn--active' : ''}`} onClick={() => setCardType('credit')}>Credito</button>
            <button type="button" className={`ct-card-type__btn ${cardType === 'debit' ? 'ct-card-type__btn--active' : ''}`} onClick={() => setCardType('debit')}>Debito</button>
          </div>
          <div className="ct-form-group">
            <label>Numero do cartao</label>
            <input className="ct-input" type="text" inputMode="numeric" placeholder="0000 0000 0000 0000" maxLength={19} />
          </div>
          <div className="ct-form-row">
            <div className="ct-form-group">
              <label>Validade</label>
              <input className="ct-input" type="text" inputMode="numeric" placeholder="MM/AA" maxLength={5} />
            </div>
            <div className="ct-form-group">
              <label>CVV</label>
              <input className="ct-input" type="text" inputMode="numeric" placeholder="123" maxLength={4} />
            </div>
          </div>
          <div className="ct-form-group">
            <label>Nome no cartao</label>
            <input className="ct-input" type="text" placeholder="Nome como no cartao" />
          </div>
          <div className="ct-form-group">
            <label>CPF do titular</label>
            <input className="ct-input" type="text" inputMode="numeric" placeholder="000.000.000-00" maxLength={14} />
          </div>
          <p className="ct-payment__security">Dados tokenizados pelo Mercado Pago (PCI DSS)</p>
        </div>
      )}

      {activeTab === 'pix' && (
        <div className="ct-payment__pix-form">
          <p className="ct-payment__pix-info">Apos confirmar, voce recebera um QR Code para pagar com Pix. A confirmacao e automatica.</p>
          <div className="ct-form-group">
            <label>CPF</label>
            <input className="ct-input" type="text" placeholder="000.000.000-00" maxLength={14} />
          </div>
        </div>
      )}

      {activeTab === 'boleto' && (
        <div className="ct-payment__boleto-form">
          <p className="ct-payment__boleto-info">Boleto com vencimento em 3 dias uteis. A confirmacao pode levar ate 2 dias uteis apos o pagamento.</p>
          <div className="ct-form-row">
            <div className="ct-form-group">
              <label>Nome</label>
              <input className="ct-input" type="text" placeholder="Nome" />
            </div>
            <div className="ct-form-group">
              <label>Sobrenome</label>
              <input className="ct-input" type="text" placeholder="Sobrenome" />
            </div>
          </div>
          <div className="ct-form-group">
            <label>CPF</label>
            <input className="ct-input" type="text" placeholder="000.000.000-00" maxLength={14} />
          </div>
        </div>
      )}

      <div className="ct-payment__notes">
        <label>Observacoes (opcional)</label>
        <textarea className="ct-textarea" placeholder="Instrucoes especiais para o pedido..." rows={3} maxLength={500} />
      </div>

      <div className="ct-payment__navigation">
        <button className="btn-secondary">Voltar</button>
        <button className="btn-primary btn-payment">
          {activeTab === 'credit_card' ? 'Pagar com Cartao' : activeTab === 'pix' ? 'Gerar Pix' : 'Gerar Boleto'} · {formatCurrency(MOCK.total)}
        </button>
      </div>
    </div>
  );
};

// Result screens preview
const ResultPreview: React.FC<{ screen: PreviewScreen }> = ({ screen }) => (
  <div className="ct-result">
    {screen === 'success' && (
      <div className="ct-result__card ct-result__card--success">
        <div className="ct-result__icon-wrap ct-result__icon-wrap--success">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><polyline points="20 6 9 17 4 12" /></svg>
        </div>
        <h2 className="ct-result__title">Pedido Confirmado!</h2>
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
        <p className="ct-result__desc">Escaneie o QR Code ou copie o codigo. O pedido e confirmado automaticamente apos o pagamento.</p>
        <div style={{ width: 200, height: 200, background: '#f0f0f0', border: '1px solid #e2e8f0', borderRadius: 8, display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#999', fontSize: '0.75rem' }}>
          QR Code Preview
        </div>
        <div className="ct-result__copy-box">
          <code className="ct-result__code">00020126580014br.gov.bcb.pix0136a1b2c3d4-e5f6-7890-abcd-ef1234567890520400005303986540{MOCK.total.toFixed(2)}5802BR5925MODIFY MARKETPLACE LTDA6009SAO PAULO62070503***6304ABCD</code>
          <button className="ct-result__btn ct-result__btn--secondary">Copiar codigo Pix</button>
        </div>
        <p className="ct-result__hint">O Pix expira em 1 hora.</p>
        <button className="ct-result__btn ct-result__btn--ghost">Meus Pedidos</button>
      </div>
    )}

    {screen === 'pending_boleto' && (
      <div className="ct-result__card ct-result__card--boleto">
        <div className="ct-result__icon-wrap ct-result__icon-wrap--boleto">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/>
            <polyline points="14 2 14 8 20 8"/><line x1="8" y1="13" x2="16" y2="13"/><line x1="8" y1="17" x2="16" y2="17"/>
          </svg>
        </div>
        <h2 className="ct-result__title">Boleto Gerado</h2>
        <p className="ct-result__desc">Vencimento em 3 dias uteis. A confirmacao pode levar ate 2 dias uteis apos o pagamento.</p>
        <button className="ct-result__btn ct-result__btn--primary">Abrir Boleto</button>
        <div className="ct-result__copy-box">
          <code className="ct-result__code">23793.38128 60000.000003 00000.000402 1 84340000015044</code>
          <button className="ct-result__btn ct-result__btn--secondary">Copiar codigo de barras</button>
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
          <span style={{ fontWeight: 600, fontSize: '0.875rem' }}>Preview: Checkout Transparente</span>
          <div style={{ display: 'flex', gap: '0.5rem', alignItems: 'center', flexWrap: 'wrap' }}>
            <label style={{ fontSize: '0.75rem', display: 'flex', alignItems: 'center', gap: '0.25rem' }}>
              <input type="checkbox" checked={showError} onChange={e => setShowError(e.target.checked)} />
              Mostrar erro
            </label>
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
              {activeScreen === 'form' ? <PaymentFormPreview /> : <ResultPreview screen={activeScreen} />}
            </div>
            <div className={s['checkout-sidebar']}>
              <OrderSummaryPreview />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
