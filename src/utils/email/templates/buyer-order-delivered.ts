/**
 * Template B8: Pedido Entregue — Avalie sua experiência
 * Gatilho: Webhook Melhor Envio — status entregue.
 */

import { wrapEmailLayout } from '../layout';

export interface BuyerOrderDeliveredEmailData {
  nome_cliente: string;
  numero_pedido: string;
  nome_marca: string;
  reviewUrl?: string;
}

export interface BuyerOrderDeliveredEmailTemplate {
  subject: string;
  html: string;
  text: string;
}

export function buyerOrderDeliveredTemplate(data: BuyerOrderDeliveredEmailData): BuyerOrderDeliveredEmailTemplate {
  const { nome_cliente, numero_pedido, nome_marca, reviewUrl } = data;
  const appUrl = import.meta.env?.VITE_APP_URL || 'https://www.modifybr.com.br';
  const url = reviewUrl || `${appUrl}/user/orders`;

  const contentHtml = `
    <h2>Olá, ${nome_cliente}!</h2>
    <p>Seu pedido #${numero_pedido} da ${nome_marca} foi entregue com sucesso.</p>
    <p>Esperamos que você tenha gostado! Sua opinião é muito importante — tanto para outros clientes quanto para a marca que fez sua peça com cuidado.</p>
    <p>Leva menos de um minuto:</p>
    <div style="text-align: center;">
      <a href="${url}" class="button">Avaliar minha compra</a>
    </div>
    <p>Se algo não saiu como esperado, estamos aqui para ajudar. É só responder este e-mail ou abrir um ticket pelo site.</p>
    <p>Obrigado por fazer parte da Modify.</p>
  `;

  const html = wrapEmailLayout({
    title: `Pedido #${numero_pedido} entregue`,
    headerTitle: 'Pedido entregue!',
    headerSubtitle: `Como foi sua experiência, ${nome_cliente}?`,
    contentHtml,
  });

  return {
    subject: `Seu pedido chegou! Como foi sua experiência, ${nome_cliente}?`,
    html,
    text: `
Olá, ${nome_cliente}!

Seu pedido #${numero_pedido} da ${nome_marca} foi entregue com sucesso.

Esperamos que você tenha gostado! Sua opinião é muito importante — tanto para outros clientes quanto para a marca que fez sua peça com cuidado.

Avaliar minha compra: ${url}

Se algo não saiu como esperado, estamos aqui para ajudar. É só responder este e-mail ou abrir um ticket pelo site.

Obrigado por fazer parte da Modify.

Equipe Modify
    `.trim(),
  };
}
