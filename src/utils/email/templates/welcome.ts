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
<p style="font-size:13px;color:#666;margin:0 0 20px;">A Modify reúne marcas autorais com peças que têm história, qualidade e personalidade. Aqui vai o que preparamos para você:</p>

<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin:0 0 20px 0;">
  <tr>
    <td style="padding:6px 0;">
      <table role="presentation" cellpadding="0" cellspacing="0" border="0" width="100%">
        <tr>
          <td width="28" valign="top" style="font-size:16px;padding-top:1px;">&#x1F50D;</td>
          <td>
            <p style="font-size:14px;font-weight:600;color:#1a1a1a;margin:0 0 2px;">Descubra peças com personalidade</p>
            <p style="font-size:12px;color:#666;margin:0;line-height:1.5;">Navegue por roupas e acessórios selecionados de marcas que você não encontra em qualquer lugar.</p>
          </td>
        </tr>
      </table>
    </td>
  </tr>
  <tr>
    <td style="padding:6px 0;">
      <table role="presentation" cellpadding="0" cellspacing="0" border="0" width="100%">
        <tr>
          <td width="28" valign="top" style="font-size:16px;padding-top:1px;">&#x2764;</td>
          <td>
            <p style="font-size:14px;font-weight:600;color:#1a1a1a;margin:0 0 2px;">Conheça quem faz cada peça</p>
            <p style="font-size:12px;color:#666;margin:0;line-height:1.5;">Cada marca tem sua loja com história, estilo e curadoria própria.</p>
          </td>
        </tr>
      </table>
    </td>
  </tr>
  <tr>
    <td style="padding:6px 0;">
      <table role="presentation" cellpadding="0" cellspacing="0" border="0" width="100%">
        <tr>
          <td width="28" valign="top" style="font-size:16px;padding-top:1px;">&#x2705;</td>
          <td>
            <p style="font-size:14px;font-weight:600;color:#1a1a1a;margin:0 0 2px;">Compre com tranquilidade</p>
            <p style="font-size:12px;color:#666;margin:0;line-height:1.5;">Pagamento seguro, frete com rastreio e suporte dedicado em cada etapa.</p>
          </td>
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
    preheader: 'Explore moda autoral e peças únicas.',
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

A Modify reúne marcas autorais com peças que têm história, qualidade e personalidade. Aqui vai o que preparamos para você:

Descubra peças com personalidade
Navegue por roupas e acessórios de marcas que você não encontra em qualquer lugar.

Conheça quem faz cada peça
Cada marca tem sua loja com história, estilo e curadoria própria.

Compre com tranquilidade
Pagamento seguro, frete com rastreio e suporte dedicado em cada etapa.

Acesse agora: ${APP_URL}

Se tiver qualquer dúvida, nossa equipe de suporte está pronta para ajudar.

---
Modify — modifybr.com.br`,
  };
}
