/**
 * Template B9: Atualização sobre seu pedido (cancelamento/devolução)
 * Gatilho: Mesmo que S13 — status do pedido.
 */

import { wrapEmailLayout } from '../layout';

export interface BuyerOrderUpdateCancellationData {
  nome_cliente: string;
  numero_pedido: string;
  tipo_evento: 'Cancelado' | 'Devolução em andamento';
  trackOrderUrl?: string;
}

export function buyerOrderUpdateCancellationTemplate(data: BuyerOrderUpdateCancellationData) {
  const { nome_cliente, numero_pedido, tipo_evento, trackOrderUrl } = data;
  const appUrl = import.meta.env?.VITE_APP_URL || 'https://www.modifybr.com';
  const url = trackOrderUrl || `${appUrl}/user/orders`;

  const contentHtml = `
    <h2>Olá, ${nome_cliente}.</h2>
    <p>Temos uma atualização sobre o seu pedido #${numero_pedido}:</p>
    <div style="background:#e5e7eb;padding:15px;border-radius:6px;margin:16px 0;">
      <p style="margin:8px 0;"><strong>Status:</strong> ${tipo_evento}</p>
    </div>
    <p>O reembolso será processado conforme a política da forma de pagamento utilizada. O prazo pode variar de acordo com a sua instituição financeira.</p>
    <p>Você pode acompanhar todos os detalhes pela sua área de pedidos:</p>
    <div style="text-align: center;">
      <a href="${url}" class="button">Acompanhar meu pedido</a>
    </div>
    <p>Se precisar de qualquer ajuda, estamos à disposição.</p>
    <p>Equipe Modify</p>
  `;

  const html = wrapEmailLayout({
    title: `Atualização sobre seu pedido #${numero_pedido}`,
    headerTitle: 'Atualização do pedido',
    headerSubtitle: `Pedido #${numero_pedido}`,
    contentHtml,
  });

  return {
    subject: `Atualização sobre seu pedido #${numero_pedido}`,
    html,
    text: `Olá, ${nome_cliente}.\n\nAtualização sobre o pedido #${numero_pedido}: ${tipo_evento}.\n\nO reembolso será processado conforme a política da forma de pagamento.\n\nAcompanhar: ${url}\n\nEquipe Modify`,
  };
}
