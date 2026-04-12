/**
 * Template: PIX Expirado para o comprador
 * Gatilho: Webhook MP detecta pagamento cancelled/expired.
 * Conteúdo: aviso de expiração + link para gerar novo PIX.
 */

import { escapeHtml } from '@utils/email/escape-html';
import { wrapEmailLayout, buildCtaButton } from '@utils/email/layout';
import type { EmailTemplate } from '@utils/email/layout';

export interface BuyerPixExpiredEmailData {
  nome_cliente: string;
  numero_pedido: string;
  valor_total: string;
  pix_page_url: string;
}

export function buyerPixExpiredTemplate(data: BuyerPixExpiredEmailData): EmailTemplate {
  const { nome_cliente, numero_pedido, valor_total, pix_page_url } = data;

  const contentHtml = `
    <h2 style="color:#1a1a1a;font-size:20px;margin:0 0 8px;">Olá, ${escapeHtml(nome_cliente)}!</h2>
    <p style="color:#525252;margin:0 0 16px;">O prazo do PIX para o pedido <strong>#${escapeHtml(numero_pedido)}</strong> no valor de <strong>R$ ${escapeHtml(valor_total)}</strong> expirou.</p>
    <p style="color:#525252;margin:0 0 24px;">Mas não se preocupe! Você pode gerar um novo código PIX e finalizar sua compra.</p>

    <div style="text-align:center;margin:28px 0;">
      ${buildCtaButton('Gerar novo PIX', pix_page_url, '#e6a57e')}
    </div>

    <p style="color:#737373;font-size:14px;text-align:center;">Se você já realizou o pagamento por outro meio, desconsidere este email.</p>
  `;

  const html = wrapEmailLayout({
    title: `PIX Expirado — Pedido #${numero_pedido}`,
    preheader: `O PIX do pedido #${numero_pedido} expirou. Gere um novo código.`,
    categoryTag: 'Pagamento',
    badge: { text: 'PIX EXPIRADO', bgColor: '#F5EFEB', textColor: '#8B5E3C' },
    contentHtml,
    footerContext: 'buyer',
    isMarketing: false,
  });

  const text = `Olá, ${nome_cliente}!\n\nO prazo do PIX para o pedido #${numero_pedido} (R$ ${valor_total}) expirou.\n\nGere um novo PIX: ${pix_page_url}\n\nSe já pagou por outro meio, desconsidere este email.\n\nEquipe Modify`;

  return { subject: `Seu PIX expirou — gere um novo para o pedido #${numero_pedido}`, html, text };
}
