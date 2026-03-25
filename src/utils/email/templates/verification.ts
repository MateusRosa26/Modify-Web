/**
 * Template de email para verificação de conta.
 * Enviado quando um usuário cria uma conta e precisa verificar o email.
 */

import { escapeHtml, sanitizeUrl } from '@utils/email/escape-html';
import { wrapEmailLayout, buildCtaButton, buildInfoGrid, APP_URL } from '@utils/email/layout';
import type { EmailTemplate } from '@utils/email/layout';

export interface VerificationEmailData {
  token?: string;
  fallbackCode?: string;
}

export function verificationTemplate(data: VerificationEmailData): EmailTemplate {
  const token = escapeHtml(data.token ?? '');
  const fallbackCode = escapeHtml(data.fallbackCode ?? '');

  const verifyUrl = sanitizeUrl(`${APP_URL}/verify-email?token=${data.token ?? ''}`);

  const contentHtml = `
<p style="font-size:20px;font-weight:700;color:#1a1a1a;margin:0 0 6px;">Verifique seu email</p>
<p style="font-size:13px;color:#666;margin:0 0 20px;">Olá! Para confirmar seu cadastro no Modify, clique no botão abaixo ou use o código de verificação.</p>

<div style="text-align:center;margin:24px 0;">
  ${buildCtaButton('Verificar Email', verifyUrl)}
</div>

<div style="margin:20px 0;">
  ${buildInfoGrid([{ label: 'Código de verificação', value: fallbackCode || '—' }])}
</div>

<p style="font-size:12px;color:#737373;line-height:1.6;margin:16px 0 8px 0;">
  Este link e código expiram em <strong>10 minutos</strong>.
</p>
<p style="font-size:12px;color:#a3a3a3;line-height:1.6;margin:0;">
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
    subject: 'Confirme seu cadastro — Modify',
    html,
    text: `Verifique seu email — Modify

Olá!

Para confirmar seu cadastro no Modify, acesse o link abaixo ou use o código de verificação.

Link de verificação:
${APP_URL}/verify-email?token=${data.token ?? ''}

Código de verificação: ${data.fallbackCode ?? ''}

Este link e código expiram em 10 minutos.

Se você não criou uma conta no Modify, ignore este email.

---
Modify — modifybr.com.br`,
  };
}
