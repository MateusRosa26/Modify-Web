/**
 * Template B10: Lembrete — Avalie sua compra
 * Gatilho: Pedido entregue há 5 dias e avaliação não realizada.
 */

import { escapeHtml, sanitizeUrl } from '@utils/email/escape-html';
import {
  APP_URL,
  buildCtaButton,
  buildInfoGrid,
  wrapEmailLayout,
} from '@utils/email/layout';
import type { EmailTemplate } from '@utils/email/layout';

export interface BuyerReviewReminderData {
  nome_cliente: string;
  numero_pedido: string;
  nome_marca: string;
  reviewUrl?: string;
}

export function buyerReviewReminderTemplate(data: BuyerReviewReminderData): EmailTemplate {
  const { nome_cliente, numero_pedido, nome_marca, reviewUrl } = data;
  const url = sanitizeUrl(reviewUrl || `${APP_URL}/minha-conta/pedidos`);

  const infoGrid = buildInfoGrid([
    { label: 'Pedido', value: `#${numero_pedido}` },
    { label: 'Marca', value: nome_marca },
  ]);

  const contentHtml = `
<p style="font-size:20px;font-weight:700;color:#1a1a1a;margin:0 0 6px;">Como foi sua experiência?</p>
<p style="font-size:13px;color:#666;margin:0 0 20px;">Olá ${escapeHtml(nome_cliente)}, avalie sua compra — seu pedido foi entregue há alguns dias e gostaríamos de saber o que você achou!</p>
${infoGrid}
<p style="font-size:14px;color:#404040;line-height:1.6;margin:20px 0 8px;">Sua avaliação ajuda outros clientes a descobrirem peças incríveis e ajuda a ${escapeHtml(nome_marca)} a continuar evoluindo. Leva menos de um minuto.</p>
<p style="font-size:14px;color:#404040;line-height:1.6;margin:0 0 24px;">A comunidade Modify cresce com a opinião de cada comprador — a sua faz diferença.</p>
${buildCtaButton('Avaliar minha compra', url)}
`;

  const subject = `${nome_cliente}, conte como foi sua compra na ${nome_marca}`;

  const html = wrapEmailLayout({
    title: subject,
    preheader: `Como foi sua experiência com a ${nome_marca}?`,
    categoryTag: 'Pedido',
    badge: { text: 'LEMBRETE', bgColor: '#FDF5F0', textColor: '#B8885E' },
    contentHtml,
    footerContext: 'buyer',
    isMarketing: false,
  });

  const text = `${nome_cliente}, avalie sua compra

Seu pedido foi entregue há alguns dias. Gostaríamos de saber o que você achou!

Pedido: #${numero_pedido}
Marca: ${nome_marca}

Sua avaliação ajuda outros clientes a descobrirem peças incríveis e ajuda a ${nome_marca} a continuar evoluindo. Leva menos de um minuto.

A comunidade Modify cresce com a opinião de cada comprador — a sua faz diferença.

Avaliar minha compra: ${url}`;

  return { subject, html, text };
}
