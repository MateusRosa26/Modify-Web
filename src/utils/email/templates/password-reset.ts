/**
 * Template de email para recuperação de senha.
 * Enviado quando um usuário solicita a redefinição de senha.
 */

import { escapeHtml } from '@utils/email/escape-html';
import { wrapEmailLayout, buildInfoGrid } from '@utils/email/layout';
import type { EmailTemplate } from '@utils/email/layout';

export interface PasswordResetEmailData {
  code?: string;
}

export function passwordResetTemplate(data: PasswordResetEmailData): EmailTemplate {
  const code = escapeHtml(data.code ?? '');

  const contentHtml = `
<p style="font-size:20px;font-weight:700;color:#1a1a1a;margin:0 0 6px;">Recuperação de senha</p>
<p style="font-size:13px;color:#666;margin:0 0 20px;">Recebemos uma solicitação para redefinir a senha da sua conta Modify. Use o código abaixo para continuar.</p>

<div style="margin:20px 0;">
  ${buildInfoGrid([{ label: 'Código de recuperação', value: code || '—' }])}
</div>

<p style="font-size:12px;color:#737373;line-height:1.6;margin:16px 0 8px 0;">
  Este código expira em <strong>15 minutos</strong>.
</p>
<p style="font-size:12px;color:#a3a3a3;line-height:1.6;margin:0;">
  Nunca compartilhe este código com ninguém. O time Modify jamais solicitará seu código de recuperação.
  Se você não solicitou a recuperação de senha, ignore este email — sua conta está segura.
</p>`;

  const html = wrapEmailLayout({
    title: 'Recuperação de senha — Modify',
    preheader: `Código de recuperação: ${data.code ?? ''}. Não compartilhe.`,
    categoryTag: 'Conta',
    contentHtml,
    footerContext: 'buyer',
    isMarketing: false,
  });

  return {
    subject: 'Recuperação de senha — Modify',
    html,
    text: `Recuperação de senha — Modify

Recuperação de Senha

Recebemos uma solicitação para redefinir a senha da sua conta Modify. Use o código abaixo para continuar.

Código de recuperação: ${data.code ?? ''}

Este código expira em 15 minutos.

Nunca compartilhe este código com ninguém. O time Modify jamais solicitará seu código de recuperação.
Se você não solicitou a recuperação de senha, ignore este email — sua conta está segura.

---
Modify — modifybr.com.br`,
  };
}
