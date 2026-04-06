/**
 * Template B9: Atualização sobre seu pedido (cancelamento/devolução)
 * Gatilho: Mesmo que S13 — status do pedido.
 */

import { escapeHtml, sanitizeUrl } from '@utils/email/escape-html';
import { wrapEmailLayout, buildCtaButton, buildInfoGrid, APP_URL } from '@utils/email/layout';
import type { EmailTemplate } from '@utils/email/layout';

export interface BuyerOrderUpdateCancellationData {
  nome_cliente: string;
  numero_pedido: string;
  tipo_evento: 'Cancelado' | 'Devolução em andamento';
  trackOrderUrl?: string;
}

export function buyerOrderUpdateCancellationTemplate(data: BuyerOrderUpdateCancellationData): EmailTemplate {
  const { nome_cliente, numero_pedido, tipo_evento, trackOrderUrl } = data;

  const rawUrl = trackOrderUrl || `${APP_URL}/minha-conta/pedidos`;
  const url = sanitizeUrl(rawUrl);
  const isCancellation = tipo_evento === 'Cancelado';

  const infoGrid = buildInfoGrid([
    { label: 'Pedido', value: `#${numero_pedido}` },
    { label: 'Status', value: tipo_evento },
  ]);

  const refundParagraph = isCancellation
    ? `<p style="font-size:13px;color:#404040;margin:20px 0 12px 0;">O reembolso será processado conforme a política da forma de pagamento utilizada. O prazo pode variar de acordo com a sua instituição financeira.</p>`
    : `<p style="font-size:13px;color:#404040;margin:20px 0 12px 0;">O reembolso será processado após a devolução ser concluída.</p>`;

  const contentHtml = `
<p style="font-size:20px;font-weight:700;color:#1a1a1a;margin:0 0 6px;">Atualização do pedido #${escapeHtml(numero_pedido)}</p>
<p style="font-size:13px;color:#666;margin:0 0 20px;">Olá ${escapeHtml(nome_cliente)}, temos uma atualização sobre o seu pedido:</p>
${infoGrid}
${refundParagraph}
<p style="font-size:13px;color:#404040;margin:0 0 20px 0;">Você pode acompanhar todos os detalhes pela sua área de pedidos:</p>
<div style="text-align:center;margin:24px 0 8px 0;">
${buildCtaButton('Acompanhar pedido', url)}
</div>
<p style="font-size:12px;color:#737373;text-align:center;margin:16px 0 0 0;">Se precisar de qualquer ajuda, estamos à disposição.</p>`;

  const html = wrapEmailLayout({
    title: `Atualização sobre seu pedido #${numero_pedido}`,
    preheader: `Atualização sobre seu pedido #${numero_pedido}.`,
    categoryTag: 'Pedido',
    badge: {
      text: isCancellation ? 'CANCELADO' : 'DEVOLUÇÃO',
      bgColor: isCancellation ? '#F5F0F0' : '#F5F2EF',
      textColor: isCancellation ? '#7A6565' : '#7A6B5E',
    },
    contentHtml,
    footerContext: 'buyer',
    isMarketing: false,
  });

  const refundText = isCancellation
    ? 'O reembolso será processado conforme a política da forma de pagamento utilizada. O prazo pode variar de acordo com a sua instituição financeira.'
    : 'O reembolso será processado após a devolução ser concluída.';

  const text = `Olá, ${nome_cliente}.

Atualização sobre o pedido #${numero_pedido}: ${tipo_evento}.

${refundText}

Você pode acompanhar todos os detalhes pela sua área de pedidos:
${rawUrl}

Se precisar de qualquer ajuda, estamos à disposição.`;

  return {
    subject: `Pedido #${numero_pedido} — ${tipo_evento}`,
    html,
    text,
  };
}
