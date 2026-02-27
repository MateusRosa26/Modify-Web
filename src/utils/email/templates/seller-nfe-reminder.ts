/**
 * Template S7: Lembrete — Seu cliente aguarda a NF-e
 * Gatilho: NF-e não anexada 2h após pagamento aprovado.
 */

import { wrapEmailLayout } from '../layout';

export interface SellerNfeReminderEmailData {
  nome_seller: string;
  numero_pedido: string;
  orderUrl?: string;
}

export interface SellerNfeReminderEmailTemplate {
  subject: string;
  html: string;
  text: string;
}

export function sellerNfeReminderTemplate(data: SellerNfeReminderEmailData): SellerNfeReminderEmailTemplate {
  const { nome_seller, numero_pedido, orderUrl } = data;
  const appUrl = import.meta.env?.VITE_APP_URL || 'https://www.modifybr.com.br';
  const url = orderUrl || `${appUrl}/seller/orders`;

  const contentHtml = `
    <h2>Olá, ${nome_seller}!</h2>
    <p>O pedido #${numero_pedido} foi aprovado há 2 horas e ainda está aguardando a Nota Fiscal.</p>
    <p>Assim que você anexar a NF-e, o botão para gerar a etiqueta de envio será liberado e você poderá dar andamento ao pedido.</p>
    <div style="text-align: center;">
      <a href="${url}" class="button">Anexar NF-e</a>
    </div>
    <p>Uma entrega rápida faz toda a diferença na experiência do cliente e nas suas avaliações.</p>
  `;

  const html = wrapEmailLayout({
    title: `Anexe a NF-e do pedido #${numero_pedido}`,
    headerTitle: 'Seu cliente está aguardando',
    headerSubtitle: `Anexe a NF-e do pedido #${numero_pedido}`,
    contentHtml,
  });

  return {
    subject: `Seu cliente está aguardando — anexe a NF-e do pedido #${numero_pedido}`,
    html,
    text: `
Olá, ${nome_seller}!

O pedido #${numero_pedido} foi aprovado há 2 horas e ainda está aguardando a Nota Fiscal.

Assim que você anexar a NF-e, o botão para gerar a etiqueta de envio será liberado e você poderá dar andamento ao pedido.

Anexar NF-e: ${url}

Uma entrega rápida faz toda a diferença na experiência do cliente e nas suas avaliações.

Equipe Modify
    `.trim(),
  };
}
