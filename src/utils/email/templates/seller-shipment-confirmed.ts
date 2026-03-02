/**
 * Template S11: Envio confirmado
 * Gatilho: Webhook Melhor Envio — status postado.
 */

import { wrapEmailLayout } from '../layout';

export interface SellerShipmentConfirmedData {
  nome_seller: string;
  numero_pedido: string;
  codigo_rastreio: string;
  previsao_entrega: string;
  orderUrl?: string;
}

export function sellerShipmentConfirmedTemplate(data: SellerShipmentConfirmedData) {
  const { nome_seller, numero_pedido, codigo_rastreio, previsao_entrega, orderUrl } = data;
  const appUrl = import.meta.env?.VITE_APP_URL || 'https://www.modifybr.com';
  const url = orderUrl || `${appUrl}/seller/orders`;

  const contentHtml = `
    <h2>Olá, ${nome_seller}!</h2>
    <p>O envio do pedido #${numero_pedido} foi confirmado com sucesso. O produto já está a caminho do cliente.</p>
    <div style="background:#e5e7eb;padding:15px;border-radius:6px;margin:16px 0;">
      <p style="margin:8px 0;"><strong>Pedido:</strong> #${numero_pedido}</p>
      <p style="margin:8px 0;"><strong>Código de rastreio:</strong> ${codigo_rastreio}</p>
      <p style="margin:8px 0;"><strong>Previsão de entrega:</strong> ${previsao_entrega}</p>
    </div>
    <p>Você será notificado quando o pedido for entregue.</p>
    <div style="text-align: center;">
      <a href="${url}" class="button">Ver detalhes do pedido</a>
    </div>
    <p>Equipe Modify</p>
  `;

  const html = wrapEmailLayout({
    title: `Envio confirmado — Pedido #${numero_pedido}`,
    headerTitle: 'Envio confirmado!',
    headerSubtitle: `Pedido #${numero_pedido} está a caminho`,
    contentHtml,
  });

  return {
    subject: `Envio confirmado! Pedido #${numero_pedido} está a caminho`,
    html,
    text: `Olá, ${nome_seller}!\n\nO envio do pedido #${numero_pedido} foi confirmado. Código de rastreio: ${codigo_rastreio}. Previsão: ${previsao_entrega}.\n\nVer detalhes: ${url}\n\nEquipe Modify`,
  };
}
