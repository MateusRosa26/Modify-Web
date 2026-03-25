/**
 * Template de email para tickets de suporte (email interno para a equipe).
 * Gatilho: abertura de novo ticket de suporte por qualquer usuário.
 */

import { escapeHtml } from '@utils/email/escape-html';
import { wrapEmailLayout, buildCtaButton, APP_URL } from '@utils/email/layout';
import type { EmailTemplate } from '@utils/email/layout';

export interface SupportTicketEmailData {
  ticketNumber: string;
  subject: string;
  category: string;
  userName: string;
  userEmail: string;
  userType: string;
  description: string;
  orderId?: string;
}

export function supportTicketTemplate(data: SupportTicketEmailData): EmailTemplate {
  const ticketNumber = escapeHtml(data.ticketNumber ?? '');
  const subject = escapeHtml(data.subject ?? '');
  const category = escapeHtml(data.category ?? '');
  const userName = escapeHtml(data.userName ?? '');
  const userEmail = escapeHtml(data.userEmail ?? '');
  const userType = escapeHtml(data.userType ?? '');
  const description = escapeHtml(data.description ?? '');
  const orderId = data.orderId ? escapeHtml(data.orderId) : null;

  const cellStyle = 'bgcolor="#f9f9f9" style="border-radius:8px;padding:12px;"';
  const labelStyle = 'style="font-size:9px;color:#737373;text-transform:uppercase;letter-spacing:1px;"';
  const valueStyle = 'style="font-size:12px;font-weight:600;color:#1a1a1a;margin-top:4px;"';

  const contentHtml = `
<p style="font-size:20px;font-weight:700;color:#1a1a1a;margin:0 0 6px;">Novo ticket recebido</p>
<p style="font-size:13px;color:#666;margin:0 0 20px;">Ticket #${ticketNumber} — ${category}. Um novo ticket de suporte foi criado e precisa de atenção.</p>

<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin:0 0 6px 0;">
  <tr>
    <td width="50%" style="width:50%;padding:3px 3px 3px 0;" valign="top">
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">
        <tr><td ${cellStyle}>
          <div ${labelStyle}>Ticket</div>
          <div ${valueStyle}>#${ticketNumber}</div>
        </td></tr>
      </table>
    </td>
    <td width="50%" style="width:50%;padding:3px 0 3px 3px;" valign="top">
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">
        <tr><td ${cellStyle}>
          <div ${labelStyle}>Categoria</div>
          <div ${valueStyle}>${category}</div>
        </td></tr>
      </table>
    </td>
  </tr>
</table>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin:0 0 6px 0;">
  <tr>
    <td width="50%" style="width:50%;padding:3px 3px 3px 0;" valign="top">
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">
        <tr><td ${cellStyle}>
          <div ${labelStyle}>Nome</div>
          <div ${valueStyle}>${userName}</div>
        </td></tr>
      </table>
    </td>
    <td width="50%" style="width:50%;padding:3px 0 3px 3px;" valign="top">
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">
        <tr><td ${cellStyle}>
          <div ${labelStyle}>Tipo</div>
          <div ${valueStyle}>${userType}</div>
        </td></tr>
      </table>
    </td>
  </tr>
</table>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin:0 0 20px 0;">
  <tr>
    <td style="padding:3px 0;" valign="top">
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">
        <tr><td ${cellStyle}>
          <div ${labelStyle}>Email</div>
          <div ${valueStyle}>${userEmail}</div>
        </td></tr>
      </table>
    </td>
  </tr>
</table>

<p style="font-size:11px;font-weight:600;color:#737373;text-transform:uppercase;letter-spacing:1px;margin:0 0 8px 0;">Descrição do problema</p>
<div style="background:#f9f9f9;border-left:4px solid #e6a57e;padding:15px;border-radius:0 4px 4px 0;margin:0 0 20px 0;">
  <p style="font-size:14px;color:#1a1a1a;line-height:1.6;margin:0;">${description}</p>
</div>

${orderId ? `<p style="font-size:14px;color:#525252;line-height:1.6;margin:0 0 16px 0;"><strong>Pedido relacionado:</strong> ${orderId}</p>` : ''}

<p style="font-size:11px;font-weight:600;color:#737373;text-transform:uppercase;letter-spacing:1px;margin:0 0 8px 0;">Próximos passos</p>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin:0 0 20px 0;">
  <tr>
    <td style="padding:3px 0;">
      <table role="presentation" cellpadding="0" cellspacing="0" border="0" width="100%">
        <tr>
          <td width="16" valign="top" style="font-size:14px;color:#737373;">•</td>
          <td style="font-size:14px;color:#525252;line-height:1.6;">Acesse o painel administrativo para responder</td>
        </tr>
      </table>
    </td>
  </tr>
  <tr>
    <td style="padding:3px 0;">
      <table role="presentation" cellpadding="0" cellspacing="0" border="0" width="100%">
        <tr>
          <td width="16" valign="top" style="font-size:14px;color:#737373;">•</td>
          <td style="font-size:14px;color:#525252;line-height:1.6;">Entre em contato com o usuário se necessário</td>
        </tr>
      </table>
    </td>
  </tr>
  <tr>
    <td style="padding:3px 0;">
      <table role="presentation" cellpadding="0" cellspacing="0" border="0" width="100%">
        <tr>
          <td width="16" valign="top" style="font-size:14px;color:#737373;">•</td>
          <td style="font-size:14px;color:#525252;line-height:1.6;">Atualize o status do ticket conforme o progresso</td>
        </tr>
      </table>
    </td>
  </tr>
</table>

<div style="text-align:center;margin:24px 0;">
  ${buildCtaButton('Ver ticket', `${APP_URL}/admin/support`)}
</div>`;

  const html = wrapEmailLayout({
    title: `Ticket #${data.ticketNumber} — ${data.subject}`,
    preheader: `Ticket #${data.ticketNumber}: ${data.subject}`,
    categoryTag: 'Suporte',
    contentHtml,
    footerContext: 'internal',
    isMarketing: false,
  });

  return {
    subject: `Ticket #${data.ticketNumber} — ${data.subject}`,
    html,
    text: `Ticket #${data.ticketNumber} — ${data.subject}

Novo ticket recebido!

Um novo ticket de suporte foi criado e precisa de atenção.

Ticket: #${data.ticketNumber}
Categoria: ${data.category}
Nome: ${data.userName}
Email: ${data.userEmail}
Tipo: ${data.userType}
${data.orderId ? `Pedido relacionado: ${data.orderId}\n` : ''}
Descrição do problema:
${data.description}

Próximos passos:
• Acesse o painel administrativo para responder
• Entre em contato com o usuário se necessário
• Atualize o status do ticket conforme o progresso

Ver ticket: ${APP_URL}/admin/support

---
Modify — modifybr.com.br`,
  };
}
