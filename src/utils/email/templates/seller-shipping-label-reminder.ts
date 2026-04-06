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

  const rawUrl = orderUrl || `${APP_URL}/vendedor/pedidos`;
  const url = sanitizeUrl(rawUrl);

  const contentHtml = `
<p style="font-size:20px;font-weight:700;color:#1a1a1a;margin:0 0 6px;">Gere a etiqueta de envio</p>
<p style="font-size:13px;color:#666;margin:0 0 12px;">Olá ${escapeHtml(nome_seller)}, o pedido #${escapeHtml(numero_pedido)} aguarda a etiqueta de envio.</p>
<p style="font-size:13px;color:#404040;margin:0 0 20px 0;">O pedido foi confirmado há 12 horas. Lembre-se: a meta é que o pedido seja postado em até 48 horas após a compra. Envios dentro do prazo garantem boas avaliações e maior visibilidade da sua loja.</p>
<div style="text-align:center;margin:24px 0 8px 0;">
${buildCtaButton('Gerar etiqueta', url)}
</div>`;

  const html = wrapEmailLayout({
    title: `Pedido #${numero_pedido}: gere a etiqueta de envio`,
    preheader: 'Postagem recomendada até amanhã. Gere a etiqueta agora.',
    categoryTag: 'Envio',
    badge: { text: 'LEMBRETE', bgColor: '#FDF5F0', textColor: '#B8885E' },
    contentHtml,
    footerContext: 'seller',
    isMarketing: false,
  });

  const text = `Olá, ${nome_seller}!

O pedido #${numero_pedido} foi confirmado há 12 horas. O próximo passo é gerar a etiqueta de envio para que o produto chegue ao seu cliente.

Lembre-se: a meta é que o pedido seja postado em até 48 horas após a compra. Envios dentro do prazo garantem boas avaliações e maior visibilidade da sua loja.

Gerar etiqueta: ${rawUrl}`;

  return {
    subject: `Gere a etiqueta agora — Pedido #${numero_pedido}`,
    html,
    text,
  };
}
