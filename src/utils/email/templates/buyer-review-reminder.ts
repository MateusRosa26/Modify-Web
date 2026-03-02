/**
 * Template B10: Lembrete — Avalie sua compra
 * Gatilho: Pedido entregue há 5 dias e avaliação não realizada.
 */

import { wrapEmailLayout } from '../layout';

export interface BuyerReviewReminderData {
  nome_cliente: string;
  numero_pedido: string;
  nome_marca: string;
  reviewUrl?: string;
}

export function buyerReviewReminderTemplate(data: BuyerReviewReminderData) {
  const { nome_cliente, numero_pedido, nome_marca, reviewUrl } = data;
  const appUrl = import.meta.env?.VITE_APP_URL || 'https://www.modifybr.com';
  const url = reviewUrl || `${appUrl}/user/orders`;

  const contentHtml = `
    <h2>Olá, ${nome_cliente}!</h2>
    <p>Seu pedido #${numero_pedido} foi entregue há alguns dias. Gostaríamos de saber o que achou!</p>
    <p>Sua avaliação ajuda outros clientes a descobrirem peças incríveis e ajuda a ${nome_marca} a continuar evoluindo.</p>
    <p>Leva menos de um minuto:</p>
    <div style="text-align: center;">
      <a href="${url}" class="button">Avaliar minha compra</a>
    </div>
    <p>Equipe Modify</p>
  `;

  const html = wrapEmailLayout({
    title: `Como foi sua experiência com a ${nome_marca}?`,
    headerTitle: 'Avalie sua compra',
    headerSubtitle: `Pedido #${numero_pedido}`,
    contentHtml,
  });

  return {
    subject: `${nome_cliente}, como foi sua experiência com a ${nome_marca}?`,
    html,
    text: `Olá, ${nome_cliente}!\n\nSeu pedido #${numero_pedido} foi entregue há alguns dias. Sua avaliação ajuda a ${nome_marca} e outros clientes.\n\nAvaliar: ${url}\n\nEquipe Modify`,
  };
}
