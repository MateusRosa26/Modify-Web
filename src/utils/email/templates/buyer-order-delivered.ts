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
  storeUrl?: string;
}

export function buyerOrderDeliveredTemplate(data: BuyerOrderDeliveredEmailData): EmailTemplate {
  const { nome_cliente, numero_pedido, nome_marca, reviewUrl, storeUrl } = data;

  const rawUrl = reviewUrl || `${APP_URL}/minha-conta/pedidos`;
  const url = sanitizeUrl(rawUrl);
  const rawStoreUrl = storeUrl || `${APP_URL}/moda-feminina`;
  const safeStoreUrl = sanitizeUrl(rawStoreUrl);

  const contentHtml = `
<p style="font-size:20px;font-weight:700;color:#1a1a1a;margin:0 0 6px;">Seu pedido chegou!</p>
<p style="font-size:13px;color:#666;margin:0 0 20px;">Olá ${escapeHtml(nome_cliente)}, seu pedido #${escapeHtml(numero_pedido)} da ${escapeHtml(nome_marca)} foi entregue com sucesso.</p>
<p style="font-size:13px;color:#404040;margin:0 0 12px 0;">Esperamos que você tenha gostado! Sua opinião é muito importante — tanto para outros clientes quanto para a marca que fez sua peça com cuidado.</p>
<p style="font-size:13px;color:#404040;margin:0 0 20px 0;">Leva menos de um minuto para avaliar:</p>
<div style="text-align:center;margin:24px 0 16px 0;">
${buildCtaButton('Avaliar minha compra', url)}
</div>
${nome_marca ? `<p style="text-align:center;margin:16px 0 0 0;"><a href="${safeStoreUrl}" style="font-size:12px;color:#B8885E;text-decoration:underline;">Explorar mais da ${escapeHtml(nome_marca)}</a></p>` : ''}
<p style="font-size:12px;color:#737373;text-align:center;margin:16px 0 0 0;">Se algo não saiu como esperado, estamos aqui para ajudar. <a href="${APP_URL}/suporte" style="color:#e6a57e;text-decoration:underline;">Abra um ticket pelo nosso suporte</a>.</p>`;

  const html = wrapEmailLayout({
    title: `Pedido #${numero_pedido} entregue`,
    preheader: 'Conta pra gente como foi sua experiência.',
    categoryTag: 'Pedido',
    badge: { text: 'ENTREGUE', bgColor: '#E8F5E9', textColor: '#2E7D32' },
    contentHtml,
    footerContext: 'buyer',
    isMarketing: false,
  });

  const text = `Pedido #${numero_pedido} chegou, ${nome_cliente}!

Seu pedido #${numero_pedido} da ${nome_marca} foi entregue com sucesso.

Esperamos que você tenha gostado! Sua opinião é muito importante — tanto para outros clientes quanto para a marca que fez sua peça com cuidado.

Avaliar minha compra: ${rawUrl}
${nome_marca ? `\nExplorar mais da ${nome_marca}: ${rawStoreUrl}\n` : ''}
Se algo não saiu como esperado, estamos aqui para ajudar. Abra um ticket pelo nosso suporte: ${APP_URL}/suporte

Obrigado por fazer parte da Modify.`;

  return {
    subject: `Pedido #${numero_pedido} chegou, ${nome_cliente}!`,
    html,
    text,
  };
}
