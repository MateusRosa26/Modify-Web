/**
 * Template S10: Último aviso — Prazo de envio expirando
 * Gatilho: Pedido confirmado há 44h e não postado.
 */

import { wrapEmailLayout } from '../layout';

export interface SellerPostReminderUrgentData {
  nome_seller: string;
  numero_pedido: string;
  orderUrl?: string;
}

export function sellerPostReminderUrgentTemplate(data: SellerPostReminderUrgentData) {
  const { nome_seller, numero_pedido, orderUrl } = data;
  const appUrl = import.meta.env?.VITE_APP_URL || 'https://www.modifybr.com';
  const url = orderUrl || `${appUrl}/seller/orders`;

  const contentHtml = `
    <h2>${nome_seller},</h2>
    <p>O pedido #${numero_pedido} está próximo de ultrapassar o prazo recomendado de 48 horas para postagem.</p>
    <p>Pedimos que você priorize o envio deste pedido o mais rápido possível. Atrasos afetam diretamente a experiência do cliente e podem resultar em avaliações negativas para sua loja.</p>
    <div style="text-align: center;">
      <a href="${url}" class="button">Resolver agora</a>
    </div>
    <p>Se você está enfrentando alguma dificuldade com este pedido, entre em contato conosco para que possamos ajudar.</p>
    <p>Equipe Modify</p>
  `;

  const html = wrapEmailLayout({
    title: `Urgente: pedido #${numero_pedido}`,
    headerTitle: 'Prazo de envio expirando',
    headerSubtitle: `Pedido #${numero_pedido}`,
    contentHtml,
  });

  return {
    subject: `Urgente: pedido #${numero_pedido} precisa ser postado nas próximas horas`,
    html,
    text: `${nome_seller},\n\nO pedido #${numero_pedido} está próximo de ultrapassar o prazo recomendado de 48 horas para postagem.\n\nResolver: ${url}\n\nSe você está enfrentando alguma dificuldade, entre em contato conosco.\n\nEquipe Modify`,
  };
}
