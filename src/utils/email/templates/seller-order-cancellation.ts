/**
 * Template S13: Notificação de cancelamento ou devolução
 * Gatilho: Status do pedido — cancelado ou devolução.
 */

import { escapeHtml, sanitizeUrl } from '@utils/email/escape-html';
import {
  APP_URL,
  buildCtaButton,
  buildInfoGrid,
  wrapEmailLayout,
} from '@utils/email/layout';
import type { EmailTemplate } from '@utils/email/layout';

export interface SellerOrderCancellationData {
  nome_seller: string;
  numero_pedido: string;
  tipo_evento: 'Cancelado' | 'Devolução solicitada';
  motivo?: string;
  orderUrl?: string;
}

export function sellerOrderCancellationTemplate(data: SellerOrderCancellationData): EmailTemplate {
  const { nome_seller, numero_pedido, tipo_evento, motivo, orderUrl } = data;
  const url = sanitizeUrl(orderUrl || `${APP_URL}/vendedor/pedidos`);
  const isCancellation = tipo_evento === 'Cancelado';

  const gridItems: Array<{ label: string; value: string }> = [
    { label: 'Pedido', value: `#${numero_pedido}` },
    { label: 'Evento', value: tipo_evento },
  ];
  if (motivo) {
    gridItems.push({ label: 'Motivo', value: motivo });
  }

  const contentHtml = `
<p style="font-size:20px;font-weight:700;color:#1a1a1a;margin:0 0 6px;">Atualização do pedido #${escapeHtml(numero_pedido)}</p>
<p style="font-size:13px;color:#666;margin:0 0 20px;">Olá ${escapeHtml(nome_seller)}, o pedido abaixo teve uma atualização de status:</p>
<p style="font-size:13px;color:#666;margin:0 0 16px;">Sabemos que cancelamentos podem ser frustrantes. Estamos aqui se precisar de ajuda.</p>
${buildInfoGrid(gridItems)}
<p style="font-size:13px;color:#404040;line-height:1.6;margin:20px 0 24px;">Você pode consultar todos os detalhes e acompanhar o processo pelo seu painel. Se tiver dúvidas, entre em contato com nosso suporte.</p>
${buildCtaButton('Ver detalhes do pedido', url)}
`;

  const subject = `Pedido #${numero_pedido} — ${tipo_evento}`;

  const html = wrapEmailLayout({
    title: subject,
    preheader: `Atualização sobre o pedido #${numero_pedido}.`,
    categoryTag: 'Vendas',
    badge: {
      text: isCancellation ? 'CANCELADO' : 'DEVOLUÇÃO',
      bgColor: isCancellation ? '#F5F0F0' : '#F5F2EF',
      textColor: isCancellation ? '#7A6565' : '#7A6B5E',
    },
    contentHtml,
    footerContext: 'seller',
    isMarketing: false,
  });

  const text = `Pedido #${numero_pedido} — atualização

Olá, ${nome_seller}. O pedido abaixo teve uma atualização de status:

Sabemos que cancelamentos podem ser frustrantes. Estamos aqui se precisar de ajuda.

Pedido: #${numero_pedido}
Evento: ${tipo_evento}${motivo ? `\nMotivo: ${motivo}` : ''}

Você pode consultar todos os detalhes e acompanhar o processo pelo seu painel.

Ver detalhes do pedido: ${url}`;

  return { subject, html, text };
}
