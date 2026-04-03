/**
 * Template: PIX Pendente para o comprador
 * Gatilho: Pagamento PIX gerado (status pending) em mp-process-payment.
 * Conteúdo: código copia-e-cola, link MP (QR visual), prazo, link página dedicada.
 */

import { escapeHtml } from '@utils/email/escape-html';
import { wrapEmailLayout, buildCtaButton } from '@utils/email/layout';
import type { EmailTemplate } from '@utils/email/layout';

export interface BuyerPixPendingEmailData {
  nome_cliente: string;
  numero_pedido: string;
  valor_total: string;
  pix_qr_code: string;
  pix_ticket_url: string;
  pix_expires_at: string;
  pix_page_url: string;
}

function formatExpiry(isoDate: string): string {
  const d = new Date(isoDate);
  return d.toLocaleString('pt-BR', {
    timeZone: 'America/Sao_Paulo',
    hour: '2-digit',
    minute: '2-digit',
    day: '2-digit',
    month: '2-digit',
  }).replace(',', ' de');
}

export function buyerPixPendingTemplate(data: BuyerPixPendingEmailData): EmailTemplate {
  const { nome_cliente, numero_pedido, valor_total, pix_qr_code, pix_ticket_url, pix_expires_at, pix_page_url } = data;
  const expiry = formatExpiry(pix_expires_at);

  const contentHtml = `
    <h2 style="color:#1a1a1a;font-size:20px;margin:0 0 8px;">Olá, ${escapeHtml(nome_cliente)}!</h2>
    <p style="color:#525252;margin:0 0 16px;">Seu pedido <strong>#${escapeHtml(numero_pedido)}</strong> foi criado com sucesso. Para finalizar, realize o pagamento via PIX.</p>

    <div style="background:#fff8f0;border:2px solid #e6a57e;border-radius:8px;padding:20px;margin:20px 0;">
      <p style="margin:0 0 8px 0;font-weight:600;color:#1a1a1a;">Valor: R$ ${escapeHtml(valor_total)}</p>
      <p style="margin:0;font-weight:600;color:#c0392b;">Código válido até ${expiry}</p>
    </div>

    <p style="font-weight:600;color:#1a1a1a;">Código PIX (copia e cola):</p>
    <div style="background:#f5f5f5;border:1px solid #d4d4d4;border-radius:6px;padding:12px;word-break:break-all;font-family:monospace;font-size:13px;margin:8px 0 20px 0;color:#525252;">
      ${escapeHtml(pix_qr_code)}
    </div>

    <div style="text-align:center;margin:24px 0;">
      ${buildCtaButton('Ver QR Code no Mercado Pago', pix_ticket_url, '#e6a57e')}
    </div>

    <p style="text-align:center;margin:12px 0 24px 0;">
      <a href="${escapeHtml(pix_page_url)}" style="color:#e6a57e;font-weight:600;font-size:14px;text-decoration:none;border:2px solid #e6a57e;border-radius:8px;padding:10px 24px;display:inline-block;">Acompanhar pagamento PIX</a>
    </p>

    <p style="color:#737373;font-size:14px;text-align:center;">Se você já realizou o pagamento, aguarde a confirmação automática.</p>
  `;

  const html = wrapEmailLayout({
    title: `PIX Pendente — Pedido #${numero_pedido}`,
    preheader: `Finalize seu pagamento PIX de R$ ${valor_total} para o pedido #${numero_pedido}.`,
    categoryTag: 'Pagamento',
    badge: { text: 'PIX PENDENTE', bgColor: '#FDF5F0', textColor: '#B8885E' },
    contentHtml,
    footerContext: 'buyer',
    isMarketing: false,
  });

  const text = `Olá, ${nome_cliente}!\n\nSeu pedido #${numero_pedido} foi criado. Finalize o pagamento via PIX.\n\nValor: R$ ${valor_total}\nCódigo válido até: ${expiry}\n\nCódigo PIX (copia e cola):\n${pix_qr_code}\n\nVer QR Code: ${pix_ticket_url}\nAcompanhar pagamento: ${pix_page_url}\n\nEquipe Modify`;

  return { subject: `Finalize o PIX do pedido #${numero_pedido} — expira em breve`, html, text };
}
