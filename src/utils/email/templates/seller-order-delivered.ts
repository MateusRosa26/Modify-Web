/**
 * Template S12: Pedido entregue com sucesso
 * Gatilho: Webhook Melhor Envio — status entregue.
 */

import { wrapEmailLayout } from '../layout';

export interface SellerOrderDeliveredData {
  nome_seller: string;
  numero_pedido: string;
  nome_cliente: string;
  data_entrega: string;
  salesUrl?: string;
}

export function sellerOrderDeliveredTemplate(data: SellerOrderDeliveredData) {
  const { nome_seller, numero_pedido, nome_cliente, data_entrega, salesUrl } = data;
  const appUrl = import.meta.env?.VITE_APP_URL || 'https://www.modifybr.com';
  const url = salesUrl || `${appUrl}/area-do-vendedor`;

  const contentHtml = `
    <h2>Olá, ${nome_seller}!</h2>
    <p>O pedido #${numero_pedido} foi entregue com sucesso ao cliente. Mais uma venda concluída na Modify!</p>
    <div style="background:#e5e7eb;padding:15px;border-radius:6px;margin:16px 0;">
      <p style="margin:8px 0;"><strong>Pedido:</strong> #${numero_pedido}</p>
      <p style="margin:8px 0;"><strong>Cliente:</strong> ${nome_cliente}</p>
      <p style="margin:8px 0;"><strong>Entregue em:</strong> ${data_entrega}</p>
    </div>
    <p>O cliente receberá um convite para avaliar a compra. Boas avaliações ajudam sua loja a se destacar na plataforma.</p>
    <div style="text-align: center;">
      <a href="${url}" class="button">Ver minhas vendas</a>
    </div>
    <p>Equipe Modify</p>
  `;

  const html = wrapEmailLayout({
    title: `Pedido #${numero_pedido} entregue`,
    headerTitle: 'Pedido entregue ao cliente!',
    headerSubtitle: `Pedido #${numero_pedido}`,
    contentHtml,
  });

  return {
    subject: `Pedido #${numero_pedido} entregue ao cliente!`,
    html,
    text: `Olá, ${nome_seller}!\n\nO pedido #${numero_pedido} foi entregue ao cliente ${nome_cliente} em ${data_entrega}.\n\nVer minhas vendas: ${url}\n\nEquipe Modify`,
  };
}
