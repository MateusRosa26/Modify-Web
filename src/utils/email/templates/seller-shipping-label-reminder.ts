/**
 * Template S8: Lembrete — Gerar etiqueta e envie
 * Gatilho: Pedido confirmado há 12h e não postado.
 */

import { wrapEmailLayout } from '../layout';

export interface SellerShippingLabelReminderData {
  nome_seller: string;
  numero_pedido: string;
  orderUrl?: string;
}

export function sellerShippingLabelReminderTemplate(data: SellerShippingLabelReminderData) {
  const { nome_seller, numero_pedido, orderUrl } = data;
  const appUrl = import.meta.env?.VITE_APP_URL || 'https://www.modifybr.com';
  const url = orderUrl || `${appUrl}/seller/orders`;

  const contentHtml = `
    <h2>Olá, ${nome_seller}!</h2>
    <p>O pedido #${numero_pedido} foi confirmado há 12 horas. O próximo passo é gerar a etiqueta de envio para que o produto chegue ao seu cliente.</p>
    <p>Lembre-se: a meta é que o pedido seja postado em até 48 horas após a compra.</p>
    <div style="text-align: center;">
      <a href="${url}" class="button">Gerar etiqueta de envio</a>
    </div>
    <p>Equipe Modify</p>
  `;

  const html = wrapEmailLayout({
    title: `Próximo passo do pedido #${numero_pedido}`,
    headerTitle: 'Gerar etiqueta de envio',
    headerSubtitle: `Pedido #${numero_pedido}`,
    contentHtml,
  });

  return {
    subject: `Próximo passo do pedido #${numero_pedido}: gerar etiqueta de envio`,
    html,
    text: `Olá, ${nome_seller}!\n\nO pedido #${numero_pedido} foi confirmado há 12 horas. O próximo passo é gerar a etiqueta de envio para que o produto chegue ao seu cliente.\n\nLembre-se: a meta é que o pedido seja postado em até 48 horas após a compra.\n\nGerar etiqueta: ${url}\n\nEquipe Modify`,
  };
}
