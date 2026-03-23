/**
 * Template S9: Falta só postar! Seu cliente está ansioso
 * Gatilho: Pedido confirmado há 30h e não postado.
 */

import { escapeHtml, sanitizeUrl } from '@utils/email/escape-html';
import { wrapEmailLayout, buildCtaButton, buildInfoGrid, APP_URL } from '@utils/email/layout';
import type { EmailTemplate } from '@utils/email/layout';

export interface SellerPostReminderData {
  nome_seller: string;
  numero_pedido: string;
  status_etiqueta: 'Gerada' | 'Pendente';
  orderUrl?: string;
}

export function sellerPostReminderTemplate(data: SellerPostReminderData): EmailTemplate {
  const { nome_seller, numero_pedido, status_etiqueta, orderUrl } = data;

  const rawUrl = orderUrl || `${APP_URL}/seller/orders`;
  const url = sanitizeUrl(rawUrl);

  const infoGrid = buildInfoGrid([
    { label: 'Pedido', value: `#${numero_pedido}` },
    { label: 'Etiqueta', value: status_etiqueta },
    { label: 'Postagem', value: 'Pendente' },
  ]);

  const contentHtml = `
<p style="font-size:18px;font-weight:700;color:#1a1a1a;margin:0 0 4px 0;">Ol&aacute;, ${escapeHtml(nome_seller)}.</p>
<p style="font-size:13px;color:#404040;margin:0 0 12px 0;">O pedido #${escapeHtml(numero_pedido)} ainda n&atilde;o foi postado. O prazo recomendado de 48 horas est&aacute; se aproximando.</p>
<p style="font-size:13px;color:#404040;margin:0 0 20px 0;">Envios dentro do prazo s&atilde;o essenciais para boas avalia&ccedil;&otilde;es e para a visibilidade da sua loja na Modify.</p>
${infoGrid}
<div style="text-align:center;margin:24px 0 8px 0;">
${buildCtaButton('Ir para o pedido', url)}
</div>`;

  const html = wrapEmailLayout({
    title: `Pedido #${numero_pedido} — prazo de envio`,
    preheader: `O prazo de envio do pedido #${numero_pedido} está se aproximando.`,
    categoryTag: 'Envio',
    badge: { text: 'LEMBRETE', bgColor: '#FFF8E1', textColor: '#F57F17' },
    contentHtml,
    footerContext: 'seller',
    isMarketing: false,
  });

  const text = `Olá, ${nome_seller}.

O pedido #${numero_pedido} ainda não foi postado. O prazo recomendado de 48 horas está se aproximando.

Envios dentro do prazo são essenciais para boas avaliações e para a visibilidade da sua loja na Modify.

Pedido: #${numero_pedido}
Etiqueta: ${status_etiqueta}
Postagem: Pendente

Ir para o pedido: ${rawUrl}

Equipe Modify`;

  return {
    subject: `Pedido #${numero_pedido} — prazo de envio`,
    html,
    text,
  };
}
