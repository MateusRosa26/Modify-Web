/**
 * Template S9: Falta só postar! Seu cliente está ansioso
 * Gatilho: Pedido confirmado há 30h e não postado.
 */

import { wrapEmailLayout } from '../layout';

export interface SellerPostReminderData {
  nome_seller: string;
  numero_pedido: string;
  status_etiqueta: 'Gerada' | 'Pendente';
  orderUrl?: string;
}

export function sellerPostReminderTemplate(data: SellerPostReminderData) {
  const { nome_seller, numero_pedido, status_etiqueta, orderUrl } = data;
  const appUrl = import.meta.env?.VITE_APP_URL || 'https://www.modifybr.com';
  const url = orderUrl || `${appUrl}/seller/orders`;

  const contentHtml = `
    <h2>Olá, ${nome_seller}.</h2>
    <p>O pedido #${numero_pedido} ainda não foi postado. O prazo recomendado de 48 horas está se aproximando.</p>
    <p>Envios dentro do prazo são essenciais para boas avaliações e para a visibilidade da sua loja na Modify.</p>
    <div style="background:#e5e7eb;padding:15px;border-radius:6px;margin:16px 0;">
      <p style="margin:8px 0;"><strong>Pedido:</strong> #${numero_pedido}</p>
      <p style="margin:8px 0;">NF-e: Anexada</p>
      <p style="margin:8px 0;">Etiqueta: ${status_etiqueta}</p>
      <p style="margin:8px 0;">Postagem: Pendente</p>
    </div>
    <div style="text-align: center;">
      <a href="${url}" class="button">Ir para o pedido</a>
    </div>
    <p>Equipe Modify</p>
  `;

  const html = wrapEmailLayout({
    title: `Pedido #${numero_pedido} — prazo de envio`,
    headerTitle: 'Prazo de envio se aproximando',
    headerSubtitle: `Pedido #${numero_pedido}`,
    contentHtml,
  });

  return {
    subject: `Pedido #${numero_pedido} — o prazo de envio está se aproximando`,
    html,
    text: `Olá, ${nome_seller}.\n\nO pedido #${numero_pedido} ainda não foi postado. O prazo recomendado de 48 horas está se aproximando.\n\nSituação: NF-e Anexada, Etiqueta ${status_etiqueta}, Postagem Pendente.\n\nIr para o pedido: ${url}\n\nEquipe Modify`,
  };
}
