/**
 * Template S17: Reengajamento — Sentimos sua falta (Seller)
 * Gatilho: Seller não acessou o painel há 30 dias (último login).
 * Envio: apenas 1 vez.
 */

import { escapeHtml, sanitizeUrl } from '@utils/email/escape-html';
import {
  APP_URL,
  buildCtaButton,
  buildInfoGrid,
  wrapEmailLayout,
} from '@utils/email/layout';
import type { EmailTemplate } from '@utils/email/layout';

export interface SellerReengagementData {
  nome_seller: string;
  dashboardUrl?: string;
}

export function sellerReengagementTemplate(data: SellerReengagementData): EmailTemplate {
  const { nome_seller, dashboardUrl } = data;
  const url = sanitizeUrl(dashboardUrl || `${APP_URL}/area-do-vendedor`);

  const actionsGrid = buildInfoGrid([
    { label: 'Vitrine', value: 'Adicione novos produtos para renovar sua vitrine' },
    { label: 'Conteúdo', value: 'Atualize fotos e descrições dos produtos existentes' },
    { label: 'Pedidos', value: 'Verifique se há mensagens ou pedidos pendentes' },
  ]);

  const contentHtml = `
<p style="font-size:22px;font-weight:700;color:#1a1a1a;margin:0 0 12px;">${escapeHtml(nome_seller)}, sua loja te espera</p>
<p style="font-size:14px;color:#404040;line-height:1.6;margin:0 0 16px;">Faz um tempo que você não acessa sua loja na Modify. Sua marca continua publicada e visível para compradores — mas lojas ativas têm muito mais destaque na plataforma.</p>
<p style="font-size:14px;font-weight:600;color:#1a1a1a;margin:0 0 12px;">O que você pode fazer agora:</p>
${actionsGrid}
<p style="font-size:14px;color:#404040;line-height:1.6;margin:20px 0 24px;">Se você está enfrentando alguma dificuldade ou tem sugestões, adoraríamos ouvir. <a href="${APP_URL}/suporte" style="color:#e6a57e;text-decoration:underline;">Entre em contato pelo nosso suporte</a>.</p>
${buildCtaButton('Acessar minha loja', url)}
`;

  const subject = `${nome_seller}, sua loja te espera`;

  const html = wrapEmailLayout({
    title: subject,
    preheader: 'Sua loja na Modify está esperando por você.',
    categoryTag: 'Sua Loja',
    contentHtml,
    footerContext: 'seller',
    isMarketing: true,
  });

  const text = `${nome_seller}, sua loja te espera

Faz um tempo que você não acessa sua loja na Modify. Sua marca continua publicada e visível para compradores — mas lojas ativas têm muito mais destaque na plataforma.

O que você pode fazer agora:

- Vitrine: adicione novos produtos para renovar sua vitrine.
- Conteúdo: atualize fotos e descrições dos produtos existentes.
- Pedidos: verifique se há mensagens ou pedidos pendentes.

Acessar minha loja: ${url}

Se você está enfrentando alguma dificuldade ou tem sugestões, entre em contato pelo nosso suporte: ${APP_URL}/suporte`;

  return { subject, html, text };
}
