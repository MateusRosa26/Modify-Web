/**
 * Template: PIX Pendente para o comprador
 * Gatilho: Pagamento PIX gerado (status pending) em mp-process-payment.
 * Conteúdo: código copia-e-cola, link MP (QR visual), prazo, link página dedicada.
 */

import { wrapEmailLayout } from '../layout';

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

const esc = (s: string) =>
  String(s ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');

export function buyerPixPendingTemplate(data: BuyerPixPendingEmailData) {
  const { nome_cliente, numero_pedido, valor_total, pix_qr_code, pix_ticket_url, pix_expires_at, pix_page_url } = data;
  const expiry = formatExpiry(pix_expires_at);

  const contentHtml = `
    <h2 style="color:#333;">Olá, ${esc(nome_cliente)}!</h2>
    <p>Seu pedido <strong>#${esc(numero_pedido)}</strong> foi criado com sucesso. Para finalizar, realize o pagamento via PIX.</p>

    <div style="background:#fff8f0;border:2px solid #e6a57e;border-radius:8px;padding:20px;margin:20px 0;">
      <p style="margin:0 0 8px 0;font-weight:600;color:#333;">Valor: R$ ${esc(valor_total)}</p>
      <p style="margin:0 0 4px 0;font-weight:600;color:#c0392b;">⏰ Pague até ${expiry}</p>
    </div>

    <p style="font-weight:600;">Código PIX (copia e cola):</p>
    <div style="background:#f3f4f6;border:1px solid #d1d5db;border-radius:6px;padding:12px;word-break:break-all;font-family:monospace;font-size:13px;margin:8px 0 20px 0;">
      ${esc(pix_qr_code)}
    </div>

    <div style="text-align:center;margin:24px 0;">
      <a href="${esc(pix_ticket_url)}" style="display:inline-block;background:#e6a57e;color:white !important;padding:14px 28px;text-decoration:none;border-radius:6px;font-weight:600;">Ver QR Code no Mercado Pago</a>
    </div>

    <p style="color:#666;font-size:14px;">Ou acesse a <a href="${esc(pix_page_url)}" style="color:#e6a57e;font-weight:600;">página do seu pagamento</a> para copiar o código ou gerar um novo PIX caso expire.</p>
  `;

  const html = wrapEmailLayout({
    title: `PIX Pendente — Pedido #${numero_pedido}`,
    headerTitle: 'Pagamento PIX Pendente',
    headerSubtitle: `Pedido #${numero_pedido}`,
    contentHtml,
  });

  const text = `Olá, ${nome_cliente}!\n\nSeu pedido #${numero_pedido} foi criado. Finalize o pagamento via PIX.\n\nValor: R$ ${valor_total}\nPague até: ${expiry}\n\nCódigo PIX (copia e cola):\n${pix_qr_code}\n\nVer QR Code: ${pix_ticket_url}\nPágina do pagamento: ${pix_page_url}\n\nEquipe Modify`;

  return { subject: `PIX Pendente — Pedido #${numero_pedido}`, html, text };
}
