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

  const rawUrl = trackOrderUrl || `${APP_URL}/user/orders`;
  const url = sanitizeUrl(rawUrl);

  const infoGrid = buildInfoGrid([
    { label: 'Pedido', value: `#${numero_pedido}` },
    { label: 'Status', value: tipo_evento },
  ]);

  const contentHtml = `
<p style="font-size:18px;font-weight:700;color:#1a1a1a;margin:0 0 4px 0;">Ol&aacute;, ${escapeHtml(nome_cliente)}.</p>
<p style="font-size:13px;color:#404040;margin:0 0 20px 0;">Temos uma atualiza&ccedil;&atilde;o sobre o seu pedido #${escapeHtml(numero_pedido)}:</p>
${infoGrid}
<p style="font-size:13px;color:#404040;margin:20px 0 12px 0;">O reembolso ser&aacute; processado conforme a pol&iacute;tica da forma de pagamento utilizada. O prazo pode variar de acordo com a sua institui&ccedil;&atilde;o financeira.</p>
<p style="font-size:13px;color:#404040;margin:0 0 20px 0;">Voc&ecirc; pode acompanhar todos os detalhes pela sua &aacute;rea de pedidos:</p>
<div style="text-align:center;margin:24px 0 8px 0;">
${buildCtaButton('Acompanhar pedido', url)}
</div>
<p style="font-size:12px;color:#737373;text-align:center;margin:16px 0 0 0;">Se precisar de qualquer ajuda, estamos &agrave; disposi&ccedil;&atilde;o.</p>`;

  const html = wrapEmailLayout({
    title: `Atualização sobre seu pedido #${numero_pedido}`,
    preheader: `Atualização sobre seu pedido #${numero_pedido}.`,
    categoryTag: 'Pedido',
    badge: { text: 'CANCELADO', bgColor: '#FFEBEE', textColor: '#C62828' },
    contentHtml,
    footerContext: 'buyer',
    isMarketing: false,
  });

  const text = `Olá, ${nome_cliente}.

Atualização sobre o pedido #${numero_pedido}: ${tipo_evento}.

O reembolso será processado conforme a política da forma de pagamento utilizada. O prazo pode variar de acordo com a sua instituição financeira.

Você pode acompanhar todos os detalhes pela sua área de pedidos:
${rawUrl}

Se precisar de qualquer ajuda, estamos à disposição.

Equipe Modify`;

  return {
    subject: `Pedido #${numero_pedido} — atualização`,
    html,
    text,
  };
}
