/**
 * Template B6: Pedido Enviado + Código de Rastreio
 * Gatilho: Webhook Melhor Envio — status postado.
 */

import { wrapEmailLayout } from '../layout';

export interface BuyerOrderShippedEmailData {
  nome_cliente: string;
  numero_pedido: string;
  nome_marca: string;
  transportadora: string;
  codigo_rastreio: string;
  previsao_entrega: string;
  trackUrl?: string;
}

export interface BuyerOrderShippedEmailTemplate {
  subject: string;
  html: string;
  text: string;
}

export function buyerOrderShippedTemplate(data: BuyerOrderShippedEmailData): BuyerOrderShippedEmailTemplate {
  const { nome_cliente, numero_pedido, nome_marca, transportadora, codigo_rastreio, previsao_entrega, trackUrl } = data;
  const url = trackUrl || `https://www.melhorenvio.com.br/rastreio/${codigo_rastreio}`;

  const contentHtml = `
    <h2>Olá, ${nome_cliente}!</h2>
    <p>Seu pedido da ${nome_marca} acabou de ser enviado e já está a caminho.</p>
    <div class="order-info" style="background:#e5e7eb;padding:15px;border-radius:6px;margin:16px 0;">
      <p><strong>Pedido:</strong> #${numero_pedido}</p>
      <p><strong>Transportadora:</strong> ${transportadora}</p>
      <p><strong>Código de rastreio:</strong> ${codigo_rastreio}</p>
      <p><strong>Previsão de entrega:</strong> ${previsao_entrega}</p>
    </div>
    <div style="text-align: center;">
      <a href="${url}" class="button">Rastrear meu pedido</a>
    </div>
    <p>Quando seu pedido chegar, adoraríamos saber o que achou. Você receberá um convite para avaliar sua experiência.</p>
  `;

  const html = wrapEmailLayout({
    title: `Pedido #${numero_pedido} enviado`,
    headerTitle: 'Pedido enviado!',
    headerSubtitle: `Seu pedido #${numero_pedido} foi enviado`,
    contentHtml,
    customStyles: '.order-info p { margin: 8px 0; }',
  });

  return {
    subject: `Seu pedido #${numero_pedido} foi enviado!`,
    html,
    text: `
Olá, ${nome_cliente}!

Seu pedido da ${nome_marca} acabou de ser enviado e já está a caminho.

Pedido: #${numero_pedido}
Transportadora: ${transportadora}
Código de rastreio: ${codigo_rastreio}
Previsão de entrega: ${previsao_entrega}

Rastrear: ${url}

Quando seu pedido chegar, adoraríamos saber o que achou. Você receberá um convite para avaliar sua experiência.

Equipe Modify
    `.trim(),
  };
}
