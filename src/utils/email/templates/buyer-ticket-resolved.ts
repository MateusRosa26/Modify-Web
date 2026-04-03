/**
 * Template B12: Ticket de suporte encerrado (Buyer)
 * Gatilho: Ticket do comprador marcado como resolvido.
 */

import { escapeHtml } from '@utils/email/escape-html';
import { wrapEmailLayout, buildCtaButton, buildInfoGrid, APP_URL } from '@utils/email/layout';
import type { EmailTemplate } from '@utils/email/layout';

export interface BuyerTicketResolvedData {
  nome_cliente: string;
  numero_ticket: string;
  assunto_ticket: string;
}

export function buyerTicketResolvedTemplate(data: BuyerTicketResolvedData): EmailTemplate {
  const nomeClienteEsc = escapeHtml(data.nome_cliente ?? '');

  const contentHtml = `
<p style="font-size:20px;font-weight:700;color:#1a1a1a;margin:0 0 6px;">Ticket resolvido!</p>
<p style="font-size:13px;color:#666;margin:0 0 20px;">Olá ${nomeClienteEsc}, seu ticket de suporte foi resolvido. Ficamos felizes em poder ajudar.</p>

<div style="margin:0 0 20px 0;">
  ${buildInfoGrid([
    { label: 'Ticket', value: `#${data.numero_ticket ?? ''}` },
    { label: 'Assunto', value: data.assunto_ticket ?? '' },
  ])}
</div>

<p style="font-size:13px;color:#525252;line-height:1.6;margin:0 0 16px 0;">
  Se precisar de mais ajuda, pode reabrir entrando em contato com nossa equipe de suporte.
</p>

<div style="text-align:center;margin:24px 0;">
  ${buildCtaButton('Ver detalhes', `${APP_URL}/minha-conta/suporte`)}
</div>`;

  const html = wrapEmailLayout({
    title: `Ticket #${data.numero_ticket} resolvido`,
    preheader: `Seu ticket #${data.numero_ticket} foi resolvido.`,
    categoryTag: 'Suporte',
    contentHtml,
    badge: { text: 'RESOLVIDO', bgColor: '#E8F5E9', textColor: '#2E7D32' },
    footerContext: 'buyer',
    isMarketing: false,
  });

  return {
    subject: `Resolvido! Seu ticket #${data.numero_ticket} foi fechado`,
    html,
    text: `Ticket #${data.numero_ticket} resolvido

Olá, ${data.nome_cliente}!

O seu ticket de suporte foi resolvido. Ficamos felizes em poder ajudar.

Ticket: #${data.numero_ticket}
Assunto: ${data.assunto_ticket}
Status: Resolvido

Se precisar de mais ajuda, pode reabrir entrando em contato com nossa equipe de suporte.

Ver detalhes: ${APP_URL}/minha-conta/suporte

---
Modify — modifybr.com.br`,
  };
}
