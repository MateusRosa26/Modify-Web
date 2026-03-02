/**
 * Template S19: Ticket de suporte encerrado (Seller)
 * Gatilho: Ticket do seller marcado como resolvido.
 * Sem CTA de avaliação por enquanto.
 */

import { wrapEmailLayout } from '../layout';

export interface SellerTicketResolvedData {
  nome_seller: string;
  numero_ticket: string;
  assunto_ticket: string;
}

export interface SellerTicketResolvedTemplate {
  subject: string;
  html: string;
  text: string;
}

const escapeHtml = (s: string) =>
  String(s ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');

export function sellerTicketResolvedTemplate(
  data: SellerTicketResolvedData
): SellerTicketResolvedTemplate {
  const { nome_seller, numero_ticket, assunto_ticket } = data;

  const contentHtml = `
    <h2>Olá, ${escapeHtml(nome_seller)}!</h2>
    <p>Informamos que o seu ticket de suporte #${escapeHtml(numero_ticket)} foi resolvido.</p>
    <div style="background:#e5e7eb;padding:15px;border-radius:6px;margin:16px 0;">
      <p style="margin:8px 0;"><strong>Resumo:</strong></p>
      <p style="margin:8px 0;">Ticket: #${escapeHtml(numero_ticket)}</p>
      <p style="margin:8px 0;">Assunto: ${escapeHtml(assunto_ticket)}</p>
      <p style="margin:8px 0;">Status: Resolvido</p>
    </div>
    <p>Se o problema não foi resolvido ou se você precisa de mais ajuda, é só responder este e-mail que reabriremos o ticket.</p>
    <p>Equipe Modify</p>
  `;

  const html = wrapEmailLayout({
    title: `Ticket #${numero_ticket} resolvido`,
    headerTitle: 'Ticket resolvido',
    headerSubtitle: `#${escapeHtml(numero_ticket)}`,
    contentHtml,
  });

  return {
    subject: `Seu ticket #${numero_ticket} foi resolvido`,
    html,
    text: `
Olá, ${nome_seller}!

Informamos que o seu ticket de suporte #${numero_ticket} foi resolvido.

Resumo:
Ticket: #${numero_ticket}
Assunto: ${assunto_ticket}
Status: Resolvido

Se o problema não foi resolvido ou se você precisa de mais ajuda, é só responder este e-mail que reabriremos o ticket.

Equipe Modify
    `.trim(),
  };
}
