/**
 * Template S11: Envio confirmado
 * Gatilho: Webhook Melhor Envio — status postado.
 */

import { escapeHtml, sanitizeUrl } from '@utils/email/escape-html';
import { wrapEmailLayout, buildCtaButton, buildInfoGrid, APP_URL } from '@utils/email/layout';
import type { EmailTemplate } from '@utils/email/layout';

export interface SellerShipmentConfirmedData {
  nome_seller: string;
  numero_pedido: string;
  codigo_rastreio: string;
  previsao_entrega: string;
  orderUrl?: string;
}

export function sellerShipmentConfirmedTemplate(data: SellerShipmentConfirmedData): EmailTemplate {
  const { nome_seller, numero_pedido, codigo_rastreio, previsao_entrega, orderUrl } = data;

  const rawUrl = orderUrl || `${APP_URL}/seller/orders`;
  const url = sanitizeUrl(rawUrl);

  const infoGrid = buildInfoGrid([
    { label: 'Código de rastreio', value: codigo_rastreio },
    { label: 'Previsão de entrega', value: previsao_entrega },
  ]);

  const contentHtml = `
<p style="font-size:18px;font-weight:700;color:#1a1a1a;margin:0 0 4px 0;">Ol&aacute;, ${escapeHtml(nome_seller)}!</p>
<p style="font-size:13px;color:#404040;margin:0 0 20px 0;">O envio do pedido #${escapeHtml(numero_pedido)} foi confirmado com sucesso. O produto j&aacute; est&aacute; a caminho do cliente.</p>
${infoGrid}
<p style="font-size:13px;color:#404040;margin:20px 0;">Avisaremos voc&ecirc; quando o pedido for entregue.</p>
<div style="text-align:center;margin:24px 0 8px 0;">
${buildCtaButton('Ver detalhes', url)}
</div>`;

  const html = wrapEmailLayout({
    title: `Envio confirmado — pedido #${numero_pedido}`,
    preheader: `Envio do pedido #${numero_pedido} confirmado.`,
    categoryTag: 'Envio',
    badge: { text: 'CONFIRMADO', bgColor: '#E8F5E9', textColor: '#2E7D32' },
    contentHtml,
    footerContext: 'seller',
    isMarketing: false,
  });

  const text = `Olá, ${nome_seller}!

O envio do pedido #${numero_pedido} foi confirmado com sucesso. O produto já está a caminho do cliente.

Código de rastreio: ${codigo_rastreio}
Previsão de entrega: ${previsao_entrega}

Avisaremos você quando o pedido for entregue.

Ver detalhes: ${rawUrl}

Equipe Modify`;

  return {
    subject: `Envio confirmado — pedido #${numero_pedido}`,
    html,
    text,
  };
}
