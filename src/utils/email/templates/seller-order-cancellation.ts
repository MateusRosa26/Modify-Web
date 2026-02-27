/**
 * Template S13: Notificação de cancelamento ou devolução
 * Gatilho: Status do pedido — cancelado ou devolução.
 */

import { wrapEmailLayout } from '../layout';

export interface SellerOrderCancellationData {
  nome_seller: string;
  numero_pedido: string;
  tipo_evento: 'Cancelado' | 'Devolução solicitada';
  motivo?: string;
  orderUrl?: string;
}

export function sellerOrderCancellationTemplate(data: SellerOrderCancellationData) {
  const { nome_seller, numero_pedido, tipo_evento, motivo, orderUrl } = data;
  const appUrl = import.meta.env?.VITE_APP_URL || 'https://www.modifybr.com';
  const url = orderUrl || `${appUrl}/seller/orders`;

  const motivoLine = motivo ? `<p style="margin:8px 0;"><strong>Motivo:</strong> ${motivo}</p>` : '';

  const contentHtml = `
    <h2>Olá, ${nome_seller}.</h2>
    <p>Informamos que o pedido #${numero_pedido} teve uma atualização:</p>
    <div style="background:#e5e7eb;padding:15px;border-radius:6px;margin:16px 0;">
      <p style="margin:8px 0;"><strong>Status:</strong> ${tipo_evento}</p>
      ${motivoLine}
    </div>
    <p>Você pode consultar todos os detalhes e acompanhar o processo pelo seu painel.</p>
    <div style="text-align: center;">
      <a href="${url}" class="button">Ver detalhes do pedido</a>
    </div>
    <p>Se tiver dúvidas sobre o processo, entre em contato conosco.</p>
    <p>Equipe Modify</p>
  `;

  const html = wrapEmailLayout({
    title: `Atualização sobre o pedido #${numero_pedido}`,
    headerTitle: 'Atualização do pedido',
    headerSubtitle: `Pedido #${numero_pedido}`,
    contentHtml,
  });

  return {
    subject: `Atualização sobre o pedido #${numero_pedido}`,
    html,
    text: `Olá, ${nome_seller}.\n\nO pedido #${numero_pedido} teve uma atualização: ${tipo_evento}${motivo ? `. Motivo: ${motivo}` : ''}.\n\nVer detalhes: ${url}\n\nEquipe Modify`,
  };
}
