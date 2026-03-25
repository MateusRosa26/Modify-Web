/**
 * Template B6: Pedido Enviado + Código de Rastreio
 * Gatilho: Webhook Melhor Envio — status postado.
 */

import { escapeHtml, sanitizeUrl } from '@utils/email/escape-html';
import { wrapEmailLayout, buildCtaButton, buildInfoGrid, APP_URL } from '@utils/email/layout';
import type { EmailTemplate } from '@utils/email/layout';

export interface BuyerOrderShippedEmailData {
  nome_cliente: string;
  numero_pedido: string;
  nome_marca: string;
  transportadora: string;
  codigo_rastreio: string;
  previsao_entrega: string;
  trackUrl?: string;
}

export function buyerOrderShippedTemplate(data: BuyerOrderShippedEmailData): EmailTemplate {
  const { nome_cliente, numero_pedido, nome_marca, transportadora, codigo_rastreio, previsao_entrega, trackUrl } = data;

  const rawUrl = trackUrl || `https://www.melhorenvio.com.br/rastreio/${codigo_rastreio}`;
  const url = sanitizeUrl(rawUrl);

  const infoGrid = buildInfoGrid([
    { label: 'Código de rastreio', value: codigo_rastreio },
    { label: 'Transportadora', value: transportadora },
    { label: 'Previsão de entrega', value: previsao_entrega },
  ]);

  const contentHtml = `
<p style="font-size:20px;font-weight:700;color:#1a1a1a;margin:0 0 6px;">Seu pedido está a caminho!</p>
<p style="font-size:13px;color:#666;margin:0 0 20px;">Olá ${escapeHtml(nome_cliente)}, a ${escapeHtml(nome_marca)} acabou de enviar seu pedido e ele já está a caminho.</p>
${infoGrid}
<p style="font-size:13px;color:#404040;margin:20px 0;">Quando seu pedido chegar, adoraríamos saber o que achou. Você receberá um convite para avaliar sua experiência.</p>
<div style="text-align:center;margin:24px 0 8px 0;">
${buildCtaButton('Rastrear pedido', url)}
</div>`;

  const html = wrapEmailLayout({
    title: `Pedido #${numero_pedido} enviado`,
    preheader: `Código de rastreio: ${codigo_rastreio}. Previsão: ${previsao_entrega}.`,
    categoryTag: 'Envio',
    badge: { text: 'ENVIADO', bgColor: '#E3F2FD', textColor: '#1565C0' },
    contentHtml,
    footerContext: 'buyer',
    isMarketing: false,
  });

  const text = `Olá, ${nome_cliente}!

Seu pedido da ${nome_marca} acabou de ser enviado e já está a caminho.

Código de rastreio: ${codigo_rastreio}
Transportadora: ${transportadora}
Previsão de entrega: ${previsao_entrega}

Rastrear pedido: ${rawUrl}

Quando seu pedido chegar, adoraríamos saber o que achou. Você receberá um convite para avaliar sua experiência.`;

  return {
    subject: `Pedido #${numero_pedido} enviado!`,
    html,
    text,
  };
}
