/**
 * Template B12: Ticket de suporte encerrado (Buyer)
 * Gatilho: Ticket do comprador marcado como resolvido.
 * Sem CTA de avaliação por enquanto.
 */

import { wrapEmailLayout } from '../layout';

export interface BuyerTicketResolvedData {
  nome_cliente: string;
  numero_ticket: string;
  assunto_ticket: string;
}

export interface BuyerTicketResolvedTemplate {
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

export function buyerTicketResolvedTemplate(
  data: BuyerTicketResolvedData
): BuyerTicketResolvedTemplate {
  const { nome_cliente, numero_ticket, assunto_ticket } = data;

  const contentHtml = `
    <h2>Olá, ${escapeHtml(nome_cliente)}!</h2>
    <p>Seu ticket de suporte #${escapeHtml(numero_ticket)} foi resolvido.</p>
    <div style="background:#e5e7eb;padding:15px;border-radius:6px;margin:16px 0;">
      <p style="margin:8px 0;"><strong>Resumo:</strong></p>
      <p style="margin:8px 0;">Ticket: #${escapeHtml(numero_ticket)}</p>
      <p style="margin:8px 0;">Assunto: ${escapeHtml(assunto_ticket)}</p>
      <p style="margin:8px 0;">Status: Resolvido</p>
    </div>
    <p>Se você ainda precisar de ajuda com este assunto, é só responder este e-mail e reabriremos seu ticket.</p>
    <p>Obrigado por contar com a Modify.</p>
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
Olá, ${nome_cliente}!

Seu ticket de suporte #${numero_ticket} foi resolvido.

Resumo:
Ticket: #${numero_ticket}
Assunto: ${assunto_ticket}
Status: Resolvido

Se você ainda precisar de ajuda com este assunto, é só responder este e-mail e reabriremos seu ticket.

Obrigado por contar com a Modify.

Equipe Modify
    `.trim(),
  };
}
