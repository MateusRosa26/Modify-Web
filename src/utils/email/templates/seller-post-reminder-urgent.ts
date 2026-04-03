/**
 * Template S10: Último aviso — Prazo de envio expirando
 * Gatilho: Pedido confirmado há 44h e não postado.
 */

import { escapeHtml, sanitizeUrl } from '@utils/email/escape-html';
import { wrapEmailLayout, buildCtaButton, APP_URL } from '@utils/email/layout';
import type { EmailTemplate } from '@utils/email/layout';

export interface SellerPostReminderUrgentData {
  nome_seller: string;
  numero_pedido: string;
  orderUrl?: string;
}

export function sellerPostReminderUrgentTemplate(data: SellerPostReminderUrgentData): EmailTemplate {
  const { nome_seller, numero_pedido, orderUrl } = data;

  const rawUrl = orderUrl || `${APP_URL}/vendedor/pedidos`;
  const url = sanitizeUrl(rawUrl);

  const contentHtml = `
<p style="font-size:20px;font-weight:700;color:#1a1a1a;margin:0 0 6px;">Últimas horas para postar!</p>
<p style="font-size:13px;color:#666;margin:0 0 12px;">Olá ${escapeHtml(nome_seller)}, o pedido #${escapeHtml(numero_pedido)} está nas últimas horas antes de ultrapassar o prazo recomendado de 48 horas para postagem.</p>
<p style="font-size:13px;color:#404040;margin:0 0 12px 0;">Pedimos que você priorize o envio deste pedido o mais rápido possível. Atrasos afetam diretamente a experiência do cliente e podem resultar em avaliações negativas para sua loja.</p>
<p style="font-size:13px;color:#404040;margin:0 0 20px 0;">Se você está enfrentando alguma dificuldade com este pedido, entre em contato conosco para que possamos ajudar.</p>
<div style="text-align:center;margin:24px 0 8px 0;">
${buildCtaButton('Resolver agora', url)}
</div>`;

  const html = wrapEmailLayout({
    title: `Pedido #${numero_pedido} — urgente`,
    preheader: 'Prazo de envio se esgotando. Acesse agora.',
    categoryTag: 'Envio',
    badge: { text: 'URGENTE', bgColor: '#F5EFEB', textColor: '#8B5E3C' },
    contentHtml,
    footerContext: 'seller',
    isMarketing: false,
  });

  const text = `${nome_seller},

O pedido #${numero_pedido} está nas últimas horas antes de ultrapassar o prazo recomendado de 48 horas para postagem.

Pedimos que você priorize o envio deste pedido o mais rápido possível. Atrasos afetam diretamente a experiência do cliente e podem resultar em avaliações negativas para sua loja.

Se você está enfrentando alguma dificuldade com este pedido, entre em contato conosco para que possamos ajudar.

Resolver agora: ${rawUrl}`;

  return {
    subject: `Últimas horas para postar o pedido #${numero_pedido}`,
    html,
    text,
  };
}
