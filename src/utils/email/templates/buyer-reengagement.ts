/**
 * Template B13: Sentimos sua falta — Descubra novidades (Buyer)
 * Gatilho: Comprador não acessou a plataforma há 45 dias (último login).
 * Envio: apenas 1 vez. Respeitar opt-out de marketing (marketing_emails).
 */

import { wrapEmailLayout } from '../layout';

export interface BuyerReengagementData {
  nome_cliente: string;
  exploreUrl?: string;
}

export interface BuyerReengagementTemplate {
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

/** URL de novidades (recém-chegados) conforme definido no planejamento Onda 4. */
const DEFAULT_EXPLORE_NEWEST =
  (import.meta.env?.VITE_APP_URL || 'https://www.modifybr.com') + '/explore/products?sort=newest';

export function buyerReengagementTemplate(
  data: BuyerReengagementData
): BuyerReengagementTemplate {
  const { nome_cliente, exploreUrl } = data;
  const url = exploreUrl || DEFAULT_EXPLORE_NEWEST;

  const contentHtml = `
    <h2>Olá, ${escapeHtml(nome_cliente)}!</h2>
    <p>Faz um tempo que você não passa pela Modify. Enquanto isso, novas marcas e peças chegaram à plataforma.</p>
    <p>A Modify reúne marcas independentes com peças únicas que você dificilmente encontra em outro lugar. Cada visita é uma chance de descobrir algo novo.</p>
    <div style="text-align: center;">
      <a href="${url}" class="button">Explorar novidades</a>
    </div>
    <p>Até logo!</p>
    <p>Equipe Modify</p>
  `;

  const html = wrapEmailLayout({
    title: 'Tem novidades esperando por você na Modify',
    headerTitle: 'Sentimos sua falta',
    headerSubtitle: `${escapeHtml(nome_cliente)}, tem novidades por aqui`,
    contentHtml,
  });

  return {
    subject: `${nome_cliente}, tem novidades esperando por você na Modify`,
    html,
    text: `
Olá, ${nome_cliente}!

Faz um tempo que você não passa pela Modify. Enquanto isso, novas marcas e peças chegaram à plataforma.

A Modify reúne marcas independentes com peças únicas que você dificilmente encontra em outro lugar. Cada visita é uma chance de descobrir algo novo.

Explorar novidades: ${url}

Até logo!

Equipe Modify
    `.trim(),
  };
}
