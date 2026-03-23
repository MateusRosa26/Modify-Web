/**
 * Template S8: Lembrete — Gerar etiqueta e envie
 * Gatilho: Pedido confirmado há 12h e não postado.
 */

import { escapeHtml, sanitizeUrl } from '@utils/email/escape-html';
import { wrapEmailLayout, buildCtaButton, APP_URL } from '@utils/email/layout';
import type { EmailTemplate } from '@utils/email/layout';

export interface SellerShippingLabelReminderData {
  nome_seller: string;
  numero_pedido: string;
  orderUrl?: string;
}

export function sellerShippingLabelReminderTemplate(data: SellerShippingLabelReminderData): EmailTemplate {
  const { nome_seller, numero_pedido, orderUrl } = data;

  const rawUrl = orderUrl || `${APP_URL}/seller/orders`;
  const url = sanitizeUrl(rawUrl);

  const contentHtml = `
<p style="font-size:18px;font-weight:700;color:#1a1a1a;margin:0 0 4px 0;">Ol&aacute;, ${escapeHtml(nome_seller)}!</p>
<p style="font-size:13px;color:#404040;margin:0 0 12px 0;">O pedido #${escapeHtml(numero_pedido)} foi confirmado h&aacute; 12 horas. O pr&oacute;ximo passo &eacute; gerar a etiqueta de envio para que o produto chegue ao seu cliente.</p>
<p style="font-size:13px;color:#404040;margin:0 0 20px 0;">Lembre-se: a meta &eacute; que o pedido seja postado em at&eacute; 48 horas ap&oacute;s a compra. Envios dentro do prazo garantem boas avalia&ccedil;&otilde;es e maior visibilidade da sua loja.</p>
<div style="text-align:center;margin:24px 0 8px 0;">
${buildCtaButton('Gerar etiqueta', url)}
</div>`;

  const html = wrapEmailLayout({
    title: `Pedido #${numero_pedido}: gere a etiqueta de envio`,
    preheader: `Pedido #${numero_pedido}: gere a etiqueta de envio.`,
    categoryTag: 'Envio',
    badge: { text: 'LEMBRETE', bgColor: '#FFF8E1', textColor: '#F57F17' },
    contentHtml,
    footerContext: 'seller',
    isMarketing: false,
  });

  const text = `Olá, ${nome_seller}!

O pedido #${numero_pedido} foi confirmado há 12 horas. O próximo passo é gerar a etiqueta de envio para que o produto chegue ao seu cliente.

Lembre-se: a meta é que o pedido seja postado em até 48 horas após a compra. Envios dentro do prazo garantem boas avaliações e maior visibilidade da sua loja.

Gerar etiqueta: ${rawUrl}

Equipe Modify`;

  return {
    subject: `Pedido #${numero_pedido}: gere a etiqueta`,
    html,
    text,
  };
}
