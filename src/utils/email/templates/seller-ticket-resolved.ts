/**
 * Template S19: Ticket de suporte encerrado (Seller)
 * Gatilho: Ticket do seller marcado como resolvido.
 */

import { escapeHtml } from '@utils/email/escape-html';
import { wrapEmailLayout, buildCtaButton, buildInfoGrid, APP_URL } from '@utils/email/layout';
import type { EmailTemplate } from '@utils/email/layout';

export interface SellerTicketResolvedData {
  nome_seller: string;
  numero_ticket: string;
  assunto_ticket: string;
}

export function sellerTicketResolvedTemplate(data: SellerTicketResolvedData): EmailTemplate {
  const nomeSellerEsc = escapeHtml(data.nome_seller ?? '');

  const contentHtml = `
<p style="font-size:20px;font-weight:700;color:#1a1a1a;margin:0 0 6px;">Ticket resolvido!</p>
<p style="font-size:13px;color:#666;margin:0 0 20px;">Olá ${nomeSellerEsc}, seu ticket de suporte foi marcado como resolvido.</p>

<div style="margin:0 0 20px 0;">
  ${buildInfoGrid([
    { label: 'Ticket', value: `#${data.numero_ticket ?? ''}` },
    { label: 'Assunto', value: data.assunto_ticket ?? '' },
  ])}
</div>

<p style="font-size:13px;color:#525252;line-height:1.6;margin:0 0 16px 0;">
  Se precisar, pode reabrir entrando em contato com nossa equipe de suporte.
</p>

<div style="text-align:center;margin:24px 0;">
  ${buildCtaButton('Ver detalhes', `${APP_URL}/vendedor/suporte`)}
</div>`;

  const html = wrapEmailLayout({
    title: `Ticket #${data.numero_ticket} resolvido`,
    preheader: `Seu ticket #${data.numero_ticket} foi resolvido.`,
    categoryTag: 'Suporte',
    contentHtml,
    badge: { text: 'RESOLVIDO', bgColor: '#E8F5E9', textColor: '#2E7D32' },
    footerContext: 'seller',
    isMarketing: false,
  });

  return {
    subject: `Ticket #${data.numero_ticket} resolvido`,
    html,
    text: `Ticket #${data.numero_ticket} resolvido

Olá, ${data.nome_seller}!

Informamos que o seu ticket de suporte foi marcado como resolvido.

Ticket: #${data.numero_ticket}
Assunto: ${data.assunto_ticket}
Status: Resolvido

Se precisar, pode reabrir entrando em contato com nossa equipe de suporte.

Ver detalhes: ${APP_URL}/vendedor/suporte

---
Modify — modifybr.com.br`,
  };
}
