/**
 * Template de email para verificação de conta.
 * Enviado quando um usuário cria uma conta e precisa verificar o email.
 */

import { escapeHtml } from '@utils/email/escape-html';
import { wrapEmailLayout, APP_URL } from '@utils/email/layout';
import type { EmailTemplate } from '@utils/email/layout';

export interface VerificationEmailData {
  token?: string;
  fallbackCode?: string;
}

export function verificationTemplate(data: VerificationEmailData): EmailTemplate {
  const fallbackCode = escapeHtml(data.fallbackCode ?? '');

  const contentHtml = `
<p style="font-size:20px;font-weight:700;color:#1a1a1a;margin:0 0 6px;text-align:center;">Verifique seu email</p>
<p style="font-size:13px;color:#666;margin:0 0 24px;text-align:center;">Olá! Para confirmar seu cadastro no Modify, use o código de verificação abaixo.</p>

<div style="margin:28px 0;text-align:center;">
  <div style="font-size:11px;color:#737373;text-transform:uppercase;letter-spacing:1.5px;margin-bottom:12px;">Código de verificação</div>
  <div style="font-size:40px;font-weight:700;color:#1a1a1a;letter-spacing:8px;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Arial,sans-serif;">${fallbackCode || '—'}</div>
</div>

<p style="font-size:12px;color:#737373;line-height:1.6;margin:16px 0 8px 0;text-align:center;">
  Este código expira em <strong>10 minutos</strong>.
</p>
<p style="font-size:12px;color:#a3a3a3;line-height:1.6;margin:0;text-align:center;">
  Se você não criou uma conta no Modify, ignore este email.
</p>`;

  const html = wrapEmailLayout({
    title: 'Verifique seu email — Modify',
    preheader: `Seu código: ${data.fallbackCode ?? ''}. Expira em 10 minutos.`,
    categoryTag: 'Conta',
    contentHtml,
    footerContext: 'buyer',
    isMarketing: false,
  });

  return {
    subject: 'Confirme seu email para começar — Modify',
    html,
    text: `Verifique seu email — Modify

Olá!

Para confirmar seu cadastro no Modify, use o código de verificação abaixo.

Código de verificação: ${data.fallbackCode ?? ''}

Este código expira em 10 minutos.

Se você não criou uma conta no Modify, ignore este email.

---
Modify — modifybr.com.br`,
  };
}
