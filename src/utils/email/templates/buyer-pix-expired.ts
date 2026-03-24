/**
 * Template: PIX Expirado para o comprador
 * Gatilho: Webhook MP detecta pagamento cancelled/expired.
 * Conteúdo: aviso de expiração + link para gerar novo PIX.
 */

import { wrapEmailLayout } from '../layout';

export interface BuyerPixExpiredEmailData {
  nome_cliente: string;
  numero_pedido: string;
  valor_total: string;
  pix_page_url: string;
}

const esc = (s: string) =>
  String(s ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');

export function buyerPixExpiredTemplate(data: BuyerPixExpiredEmailData) {
  const { nome_cliente, numero_pedido, valor_total, pix_page_url } = data;

  const contentHtml = `
    <h2 style="color:#333;">Olá, ${esc(nome_cliente)}!</h2>
    <p>O prazo do PIX para o pedido <strong>#${esc(numero_pedido)}</strong> no valor de <strong>R$ ${esc(valor_total)}</strong> expirou.</p>
    <p>Mas não se preocupe! Você pode gerar um novo código PIX e finalizar sua compra.</p>

    <div style="text-align:center;margin:28px 0;">
      <a href="${esc(pix_page_url)}" style="display:inline-block;background:#e6a57e;color:white !important;padding:14px 28px;text-decoration:none;border-radius:6px;font-weight:600;">Gerar novo PIX</a>
    </div>

    <p style="color:#666;font-size:14px;">Se você já realizou o pagamento por outro meio, desconsidere este email.</p>
  `;

  const html = wrapEmailLayout({
    title: `PIX Expirado — Pedido #${numero_pedido}`,
    headerTitle: 'PIX Expirado',
    headerSubtitle: `Pedido #${numero_pedido}`,
    contentHtml,
  });

  const text = `Olá, ${nome_cliente}!\n\nO prazo do PIX para o pedido #${numero_pedido} (R$ ${valor_total}) expirou.\n\nGere um novo PIX: ${pix_page_url}\n\nSe já pagou por outro meio, desconsidere este email.\n\nEquipe Modify`;

  return { subject: `PIX Expirado — Pedido #${numero_pedido}`, html, text };
}
