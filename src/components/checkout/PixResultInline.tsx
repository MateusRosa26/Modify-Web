// src/components/checkout/PixResultInline.tsx
import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { type TransparentPaymentResult } from '@hooks/checkout/useTransparentPayment';
import { formatCurrency } from '@utils/formatters';
import { usePixCountdown } from '@hooks/checkout/usePixCountdown';

interface PixResultInlineProps {
  result: TransparentPaymentResult;
  total: number;
  onSuccessNavigate: (orderId: string) => void;
}

export const PixResultInline: React.FC<PixResultInlineProps> = ({ result, total, onSuccessNavigate }) => {
  const navigate = useNavigate();
  const [copied, setCopied] = useState(false);

  // Compute expiry once on mount — Pix expires in 1 hour
  const [expiresAt] = useState(() => new Date(Date.now() + 60 * 60 * 1000).toISOString());

  const { display, expired, secondsLeft, isPaid } = usePixCountdown({
    expiresAt,
    orderId: result.order_id,
    enabled: true,
  });

  const handleCopy = async () => {
    if (!result.qr_code) return;
    try {
      await navigator.clipboard.writeText(result.qr_code);
    } catch {
      const textarea = document.createElement('textarea');
      textarea.value = result.qr_code;
      textarea.style.position = 'fixed';
      textarea.style.opacity = '0';
      document.body.appendChild(textarea);
      textarea.select();
      document.execCommand('copy');
      document.body.removeChild(textarea);
    }
    setCopied(true);
    setTimeout(() => setCopied(false), 3000);
  };

  // Success screen — payment detected via polling
  if (isPaid) {
    return (
      <div className="ct-result">
        <div className="ct-result__card ct-result__card--success">
          <div className="ct-result__icon-wrap ct-result__icon-wrap--success">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
              <polyline points="20 6 9 17 4 12" />
            </svg>
          </div>
          <h2 className="ct-result__title">Pagamento Confirmado!</h2>
          <p className="ct-result__desc">Seu Pix foi recebido. Você receberá a confirmacao por e-mail em breve.</p>
          <div className="ct-result__summary">
            <span className="ct-result__summary-label">Total pago</span>
            <span className="ct-result__summary-value">{formatCurrency(total)}</span>
          </div>
          <button className="ct-result__btn ct-result__btn--primary" onClick={() => onSuccessNavigate(result.order_id)}>
            Ver Meu Pedido
          </button>
        </div>
      </div>
    );
  }

  // Countdown CSS modifier
  const countdownClass = expired
    ? 'ct-pix-countdown ct-pix-countdown--expired'
    : secondsLeft <= 60
    ? 'ct-pix-countdown ct-pix-countdown--critical'
    : secondsLeft <= 300
    ? 'ct-pix-countdown ct-pix-countdown--warning'
    : 'ct-pix-countdown';

  return (
    <div className="ct-result">
      <div className="ct-result__card ct-result__card--pix">
        <div className="ct-result__icon-wrap ct-result__icon-wrap--pix">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <rect x="3" y="3" width="7" height="7"/><rect x="14" y="3" width="7" height="7"/>
            <rect x="3" y="14" width="7" height="7"/><rect x="14" y="14" width="3" height="3"/>
          </svg>
        </div>

        <h2 className="ct-result__title">Pague com Pix</h2>
        <p className="ct-result__desc">
          Escaneie o QR Code ou copie o codigo. O pedido e confirmado automaticamente apos o pagamento.
        </p>

        {/* Countdown */}
        <div className={countdownClass}>
          {expired ? 'Pix expirado' : `Expira em ${display}`}
        </div>

        {/* QR Code */}
        {result.qr_code_base64 && (
          <img
            src={`data:image/png;base64,${result.qr_code_base64}`}
            alt="QR Code Pix"
            className="ct-result__qr"
          />
        )}

        {/* Copy box */}
        {result.qr_code && (
          <div className="ct-result__copy-box">
            <code className="ct-result__code">{result.qr_code}</code>
            <button
              className={`ct-result__btn ct-result__btn--secondary${copied ? ' ct-result__btn--copied' : ''}`}
              onClick={handleCopy}
              disabled={expired}
            >
              {copied ? 'Copiado!' : 'Copiar codigo Pix'}
            </button>
          </div>
        )}

        {/* Polling status indicator */}
        {!expired && (
          <div className="ct-pix-status">
            <span className="ct-pix-status__dot" />
            Aguardando confirmacao do pagamento...
          </div>
        )}

        {expired && (
          <p className="ct-result__hint">
            O codigo Pix expirou. Verifique seus pedidos ou gere um novo Pix.
          </p>
        )}

        <button className="ct-result__btn ct-result__btn--ghost" onClick={() => navigate('/minha-conta/pedidos')}>
          Meus Pedidos
        </button>
      </div>
    </div>
  );
};
