/**
 * Template B8: Pedido Entregue — Avalie sua experiência
 * Gatilho: Webhook Melhor Envio — status entregue.
 */

import { escapeHtml, sanitizeUrl } from '@utils/email/escape-html';
import { wrapEmailLayout, buildCtaButton, APP_URL } from '@utils/email/layout';
import type { EmailTemplate } from '@utils/email/layout';

export interface BuyerOrderDeliveredEmailData {
  nome_cliente: string;
  numero_pedido: string;
  nome_marca: string;
  reviewUrl?: string;
}

export function buyerOrderDeliveredTemplate(data: BuyerOrderDeliveredEmailData): EmailTemplate {
  const { nome_cliente, numero_pedido, nome_marca, reviewUrl } = data;

  const rawUrl = reviewUrl || `${APP_URL}/user/orders`;
  const url = sanitizeUrl(rawUrl);

  const contentHtml = `
<p style="font-size:18px;font-weight:700;color:#1a1a1a;margin:0 0 4px 0;">Ol&aacute;, ${escapeHtml(nome_cliente)}!</p>
<p style="font-size:13px;color:#404040;margin:0 0 12px 0;">Seu pedido #${escapeHtml(numero_pedido)} da ${escapeHtml(nome_marca)} foi entregue com sucesso.</p>
<p style="font-size:13px;color:#404040;margin:0 0 12px 0;">Esperamos que voc&ecirc; tenha gostado! Sua opini&atilde;o &eacute; muito importante — tanto para outros clientes quanto para a marca que fez sua pe&ccedil;a com cuidado.</p>
<p style="font-size:13px;color:#404040;margin:0 0 20px 0;">Leva menos de um minuto para avaliar:</p>
<div style="text-align:center;margin:24px 0 16px 0;">
${buildCtaButton('Avaliar minha compra', url)}
</div>
<p style="font-size:12px;color:#737373;text-align:center;margin:16px 0 0 0;">Se algo n&atilde;o saiu como esperado, estamos aqui para ajudar. &Eacute; s&oacute; responder este e-mail ou abrir um ticket pelo site.</p>`;

  const html = wrapEmailLayout({
    title: `Pedido #${numero_pedido} entregue`,
    preheader: 'Conta pra gente como foi sua experiência.',
    categoryTag: 'Pedido',
    badge: { text: 'ENTREGUE', bgColor: '#E8F5E9', textColor: '#2E7D32' },
    contentHtml,
    footerContext: 'buyer',
    isMarketing: false,
  });

  const text = `Olá, ${nome_cliente}!

Seu pedido #${numero_pedido} da ${nome_marca} foi entregue com sucesso.

Esperamos que você tenha gostado! Sua opinião é muito importante — tanto para outros clientes quanto para a marca que fez sua peça com cuidado.

Avaliar minha compra: ${rawUrl}

Se algo não saiu como esperado, estamos aqui para ajudar. É só responder este e-mail ou abrir um ticket pelo site.

Obrigado por fazer parte da Modify.

Equipe Modify`;

  return {
    subject: `Seu pedido chegou, ${nome_cliente}!`,
    html,
    text,
  };
}
