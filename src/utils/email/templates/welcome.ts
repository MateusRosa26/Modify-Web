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

<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin:0 0 24px 0;">
  <tr>
    <td style="padding:6px 0;">
      <table role="presentation" cellpadding="0" cellspacing="0" border="0" width="100%">
        <tr>
          <td width="24" valign="top" style="font-size:13px;color:#e6a57e;font-weight:700;padding-top:2px;">&#x25CF;</td>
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
          <td width="24" valign="top" style="font-size:13px;color:#e6a57e;font-weight:700;padding-top:2px;">&#x25CF;</td>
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
          <td width="24" valign="top" style="font-size:13px;color:#e6a57e;font-weight:700;padding-top:2px;">&#x25CF;</td>
          <td>
            <p style="font-size:14px;font-weight:600;color:#1a1a1a;margin:0 0 2px;">Compre com tranquilidade</p>
            <p style="font-size:12px;color:#666;margin:0;line-height:1.5;">Pagamento seguro, frete com rastreio e suporte dedicado em cada etapa.</p>
          </td>
        </tr>
      </table>
    </td>
  </tr>
</table>

<div style="background:#FDF5F0;border-radius:8px;padding:16px;margin:0 0 24px 0;text-align:center;">
  <p style="font-size:14px;font-weight:600;color:#1a1a1a;margin:0 0 4px;">Presente de boas-vindas</p>
  <p style="font-size:13px;color:#666;margin:0 0 8px;">Use o cupom abaixo e ganhe 10% de desconto na sua primeira compra:</p>
  <div style="display:inline-block;background:#ffffff;border:2px dashed #e6a57e;border-radius:6px;padding:8px 24px;">
    <span style="font-size:18px;font-weight:700;color:#e6a57e;letter-spacing:2px;">BEMVINDO10</span>
  </div>
</div>

<div style="text-align:center;margin:0 0 24px 0;">
  ${buildCtaButton('Começar a explorar', APP_URL)}
</div>

<p style="font-size:12px;color:#737373;line-height:1.6;margin:0;">
  Se tiver qualquer dúvida, nossa equipe de suporte está pronta para ajudar.
</p>`;

  const subjectLine = data.name ? `Bem-vindo à Modify, ${data.name}!` : 'Bem-vindo à Modify!';

  const html = wrapEmailLayout({
    title: subjectLine,
    preheader: 'Use o cupom BEMVINDO10 e ganhe 10% na primeira compra.',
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

Presente de boas-vindas:
Use o cupom BEMVINDO10 e ganhe 10% de desconto na sua primeira compra.

Acesse agora: ${APP_URL}

Se tiver qualquer dúvida, nossa equipe de suporte está pronta para ajudar.

---
Modify — modifybr.com.br`,
  };
}
