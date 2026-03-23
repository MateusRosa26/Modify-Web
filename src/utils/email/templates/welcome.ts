/**
 * Template de email de boas-vindas.
 * Enviado quando um usuário conclui o cadastro no Modify.
 */

import { escapeHtml } from '@utils/email/escape-html';
import { wrapEmailLayout, buildCtaButton, APP_URL } from '@utils/email/layout';
import type { EmailTemplate } from '@utils/email/layout';

export interface WelcomeEmailData {
  name?: string;
}

export function welcomeTemplate(data: WelcomeEmailData): EmailTemplate {
  const displayName = data.name ? escapeHtml(data.name) : '';

  const contentHtml = `
<p style="font-size:20px;font-weight:700;color:#1a1a1a;margin:0 0 6px;">${displayName ? `Bem-vindo à Modify, ${displayName}!` : 'Bem-vindo à Modify!'}</p>
<p style="font-size:13px;color:#666;margin:0 0 20px;">Seja bem-vindo ao marketplace de moda autoral brasileira. Estamos felizes em ter você aqui.</p>

<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin:0 0 20px 0;">
  <tr>
    <td style="padding:4px 0 4px 0;">
      <table role="presentation" cellpadding="0" cellspacing="0" border="0" width="100%">
        <tr>
          <td width="20" valign="top" style="font-size:14px;color:#e6a57e;font-weight:700;padding-top:1px;">—</td>
          <td style="font-size:14px;color:#525252;line-height:1.6;">Explorar produtos de designers independentes</td>
        </tr>
      </table>
    </td>
  </tr>
  <tr>
    <td style="padding:4px 0 4px 0;">
      <table role="presentation" cellpadding="0" cellspacing="0" border="0" width="100%">
        <tr>
          <td width="20" valign="top" style="font-size:14px;color:#e6a57e;font-weight:700;padding-top:1px;">—</td>
          <td style="font-size:14px;color:#525252;line-height:1.6;">Conhecer a história por trás de cada marca</td>
        </tr>
      </table>
    </td>
  </tr>
  <tr>
    <td style="padding:4px 0 4px 0;">
      <table role="presentation" cellpadding="0" cellspacing="0" border="0" width="100%">
        <tr>
          <td width="20" valign="top" style="font-size:14px;color:#e6a57e;font-weight:700;padding-top:1px;">—</td>
          <td style="font-size:14px;color:#525252;line-height:1.6;">Comprar com segurança e frete facilitado</td>
        </tr>
      </table>
    </td>
  </tr>
</table>

<div style="text-align:center;margin:24px 0;">
  ${buildCtaButton('Começar a explorar', APP_URL)}
</div>

<p style="font-size:12px;color:#737373;line-height:1.6;margin:20px 0 0 0;">
  Se tiver qualquer dúvida, nossa equipe de suporte está pronta para ajudar.
</p>`;

  const subjectLine = data.name ? `Bem-vindo à Modify, ${data.name}!` : 'Bem-vindo à Modify!';

  const html = wrapEmailLayout({
    title: subjectLine,
    preheader: 'Explore moda autoral de marcas independentes.',
    categoryTag: 'Conta',
    contentHtml,
    footerContext: 'buyer',
    isMarketing: false,
  });

  return {
    subject: subjectLine,
    html,
    text: `${subjectLine}

Olá${data.name ? `, ${data.name}` : ''}!

Seja bem-vindo à Modify, o marketplace de moda autoral brasileira. Estamos felizes em ter você aqui.

O que você pode fazer:
— Explorar produtos de designers independentes
— Conhecer a história por trás de cada marca
— Comprar com segurança e frete facilitado

Acesse agora: ${APP_URL}

Se tiver qualquer dúvida, nossa equipe de suporte está pronta para ajudar.

---
Modify — modifybr.com.br`,
  };
}
