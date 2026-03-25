/**
 * Template B13: Sentimos sua falta — Descubra novidades (Buyer)
 * Gatilho: Comprador não acessou a plataforma há 45 dias (último login).
 * Envio: apenas 1 vez. Respeitar opt-out de marketing (marketing_emails).
 */

import { escapeHtml, sanitizeUrl } from '@utils/email/escape-html';
import {
  APP_URL,
  buildCtaButton,
  wrapEmailLayout,
} from '@utils/email/layout';
import type { EmailTemplate } from '@utils/email/layout';

export interface BuyerReengagementData {
  nome_cliente: string;
  exploreUrl?: string;
}

export function buyerReengagementTemplate(data: BuyerReengagementData): EmailTemplate {
  const { nome_cliente, exploreUrl } = data;
  const url = sanitizeUrl(exploreUrl || `${APP_URL}/explore/products?sort=newest`);

  const contentHtml = `
<p style="font-size:20px;font-weight:700;color:#1a1a1a;margin:0 0 12px;">${escapeHtml(nome_cliente)}, tem novidades na Modify</p>
<p style="font-size:14px;color:#404040;line-height:1.6;margin:0 0 16px;">Faz um tempo que você não passa por aqui. Enquanto isso, novas marcas e peças chegaram à plataforma — e vale a pena conferir.</p>
<p style="font-size:14px;color:#404040;line-height:1.6;margin:0 0 24px;">A Modify reúne marcas autorais com peças únicas que você dificilmente encontra em outro lugar. Cada visita é uma chance de descobrir algo novo.</p>
${buildCtaButton('Explorar novidades', url)}
`;

  const subject = `${nome_cliente}, tem novidades na Modify`;

  const html = wrapEmailLayout({
    title: subject,
    preheader: 'Novas marcas e produtos esperando por você.',
    categoryTag: 'Novidades',
    contentHtml,
    footerContext: 'buyer',
    isMarketing: true,
  });

  const text = `${nome_cliente}, tem novidades na Modify

Faz um tempo que você não passa por aqui. Enquanto isso, novas marcas e peças chegaram à plataforma — e vale a pena conferir.

A Modify reúne marcas autorais com peças únicas que você dificilmente encontra em outro lugar. Cada visita é uma chance de descobrir algo novo.

Explorar novidades: ${url}

Até logo!`;

  return { subject, html, text };
}
