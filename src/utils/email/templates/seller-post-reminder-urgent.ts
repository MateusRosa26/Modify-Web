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

  const rawUrl = orderUrl || `${APP_URL}/seller/orders`;
  const url = sanitizeUrl(rawUrl);

  const contentHtml = `
<p style="font-size:18px;font-weight:700;color:#1a1a1a;margin:0 0 4px 0;">${escapeHtml(nome_seller)},</p>
<p style="font-size:13px;color:#404040;margin:0 0 12px 0;">O pedido #${escapeHtml(numero_pedido)} est&aacute; nas &uacute;ltimas horas antes de ultrapassar o prazo recomendado de 48 horas para postagem.</p>
<p style="font-size:13px;color:#404040;margin:0 0 12px 0;">Pedimos que voc&ecirc; priorize o envio deste pedido o mais r&aacute;pido poss&iacute;vel. Atrasos afetam diretamente a experi&ecirc;ncia do cliente e podem resultar em avalia&ccedil;&otilde;es negativas para sua loja.</p>
<p style="font-size:13px;color:#404040;margin:0 0 20px 0;">Se voc&ecirc; est&aacute; enfrentando alguma dificuldade com este pedido, entre em contato conosco para que possamos ajudar.</p>
<div style="text-align:center;margin:24px 0 8px 0;">
${buildCtaButton('Resolver agora', url, '#DC2626')}
</div>`;

  const html = wrapEmailLayout({
    title: `Pedido #${numero_pedido} — urgente`,
    preheader: 'Prazo de envio se esgotando. Acesse agora.',
    categoryTag: 'Envio',
    badge: { text: 'URGENTE', bgColor: '#FFF3E0', textColor: '#E65100' },
    contentHtml,
    ctaColor: '#DC2626',
    footerContext: 'seller',
    isMarketing: false,
  });

  const text = `${nome_seller},

O pedido #${numero_pedido} está nas últimas horas antes de ultrapassar o prazo recomendado de 48 horas para postagem.

Pedimos que você priorize o envio deste pedido o mais rápido possível. Atrasos afetam diretamente a experiência do cliente e podem resultar em avaliações negativas para sua loja.

Se você está enfrentando alguma dificuldade com este pedido, entre em contato conosco para que possamos ajudar.

Resolver agora: ${rawUrl}

Equipe Modify`;

  return {
    subject: `Pedido #${numero_pedido} — urgente`,
    html,
    text,
  };
}
