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

  const rawUrl = orderUrl || `${APP_URL}/vendedor/pedidos`;
  const url = sanitizeUrl(rawUrl);

  const infoGrid = buildInfoGrid([
    { label: 'Pedido', value: `#${numero_pedido}` },
    { label: 'Etiqueta', value: status_etiqueta },
    { label: 'Postagem', value: 'Pendente' },
  ]);

  const contentHtml = `
<p style="font-size:20px;font-weight:700;color:#1a1a1a;margin:0 0 6px;">Prazo de envio se aproximando</p>
<p style="font-size:13px;color:#666;margin:0 0 20px;">Olá ${escapeHtml(nome_seller)}, o pedido #${escapeHtml(numero_pedido)} ainda não foi postado e o prazo recomendado de 48 horas está se aproximando.</p>
<p style="font-size:13px;color:#404040;margin:0 0 20px 0;">O prazo de 48 horas está perto de expirar. Priorize o envio deste pedido para manter boas avaliações e a visibilidade da sua loja.</p>
${infoGrid}
<div style="text-align:center;margin:24px 0 8px 0;">
${buildCtaButton('Ir para o pedido', url)}
</div>`;

  const html = wrapEmailLayout({
    title: `Pedido #${numero_pedido} — prazo de envio`,
    preheader: `O prazo de envio do pedido #${numero_pedido} está se aproximando.`,
    categoryTag: 'Envio',
    badge: { text: 'LEMBRETE', bgColor: '#FDF5F0', textColor: '#B8885E' },
    contentHtml,
    footerContext: 'seller',
    isMarketing: false,
  });

  const text = `Olá, ${nome_seller}.

O pedido #${numero_pedido} ainda não foi postado. O prazo recomendado de 48 horas está se aproximando.

O prazo de 48 horas está perto de expirar. Priorize o envio deste pedido para manter boas avaliações e a visibilidade da sua loja.

Pedido: #${numero_pedido}
Etiqueta: ${status_etiqueta}
Postagem: Pendente

Ir para o pedido: ${rawUrl}`;

  return {
    subject: `Poste hoje! Prazo do pedido #${numero_pedido} está acabando`,
    html,
    text,
  };
}
