/**
 * Template S4: Nudge de ativação — Sua loja está quase pronta
 * Gatilho: Seller verificou e-mail há 3 dias e não cadastrou nenhum produto.
 * Envio: apenas 1 vez na vida por seller.
 */

import { wrapEmailLayout } from '../layout';

export interface SellerActivationNudgeData {
  nome_seller: string;
  addProductUrl?: string;
}

export interface SellerActivationNudgeTemplate {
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

export function sellerActivationNudgeTemplate(
  data: SellerActivationNudgeData
): SellerActivationNudgeTemplate {
  const { nome_seller, addProductUrl } = data;
  const appUrl = import.meta.env?.VITE_APP_URL || 'https://www.modifybr.com';
  const url = addProductUrl || `${appUrl}/seller/products/new`;

  const contentHtml = `
    <h2>Olá, ${escapeHtml(nome_seller)}!</h2>
    <p>Vimos que você criou sua conta na Modify, mas ainda não cadastrou seu primeiro produto. Sabemos que dar o primeiro passo pode parecer trabalhoso, mas é mais simples do que parece.</p>
    <p>Para começar a vender, você só precisa:</p>
    <ol>
      <li>Cadastrar pelo menos um produto com fotos e descrição</li>
      <li>Configurar seu método de envio</li>
      <li>Pronto — sua loja já estará visível para compradores</li>
    </ol>
    <p>O primeiro produto costuma levar menos de 10 minutos para cadastrar. E se precisar de ajuda, nosso guia de onboarding cobre tudo passo a passo.</p>
    <div style="text-align: center;">
      <a href="${url}" class="button">Cadastrar meu primeiro produto</a>
    </div>
    <p>Estamos aqui para ajudar no que precisar.</p>
    <p>Equipe Modify</p>
  `;

  const html = wrapEmailLayout({
    title: 'Sua loja na Modify está quase pronta',
    headerTitle: 'Sua loja está quase pronta',
    headerSubtitle: `${escapeHtml(nome_seller)}, falta pouco!`,
    contentHtml,
  });

  return {
    subject: `${nome_seller}, sua loja na Modify está quase pronta`,
    html,
    text: `
Olá, ${nome_seller}!

Vimos que você criou sua conta na Modify, mas ainda não cadastrou seu primeiro produto. Sabemos que dar o primeiro passo pode parecer trabalhoso, mas é mais simples do que parece.

Para começar a vender, você só precisa:
1. Cadastrar pelo menos um produto com fotos e descrição
2. Configurar seu método de envio
3. Pronto — sua loja já estará visível para compradores

O primeiro produto costuma levar menos de 10 minutos para cadastrar. E se precisar de ajuda, nosso guia de onboarding cobre tudo passo a passo.

Cadastrar meu primeiro produto: ${url}

Estamos aqui para ajudar no que precisar.

Equipe Modify
    `.trim(),
  };
}
