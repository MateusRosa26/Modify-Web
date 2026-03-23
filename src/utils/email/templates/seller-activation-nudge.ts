/**
 * Template S4: Nudge de ativação — Sua loja está quase pronta
 * Gatilho: Seller verificou e-mail há 3 dias e não cadastrou nenhum produto.
 * Envio: apenas 1 vez na vida por seller.
 */

import { escapeHtml, sanitizeUrl } from '@utils/email/escape-html';
import {
  APP_URL,
  buildCtaButton,
  buildInfoGrid,
  wrapEmailLayout,
} from '@utils/email/layout';
import type { EmailTemplate } from '@utils/email/layout';

export interface SellerActivationNudgeData {
  nome_seller: string;
  addProductUrl?: string;
}

export function sellerActivationNudgeTemplate(data: SellerActivationNudgeData): EmailTemplate {
  const { nome_seller, addProductUrl } = data;
  const url = sanitizeUrl(addProductUrl || `${APP_URL}/seller/products/new`);

  const stepsGrid = buildInfoGrid([
    { label: 'Passo 1', value: 'Adicionar fotos e descrição' },
    { label: 'Passo 2', value: 'Configurar envio' },
    { label: 'Passo 3', value: 'Publicar e vender' },
  ]);

  const contentHtml = `
<p style="font-size:20px;font-weight:700;color:#1a1a1a;margin:0 0 6px;">Sua loja está quase pronta!</p>
<p style="font-size:13px;color:#666;margin:0 0 16px;">Olá ${escapeHtml(nome_seller)}, falta pouco para sua loja entrar no ar.</p>
<p style="font-size:14px;color:#404040;line-height:1.6;margin:0 0 16px;">Vimos que você criou sua conta na Modify, mas ainda não cadastrou seu primeiro produto. Sabemos que dar o primeiro passo pode parecer trabalhoso — mas é mais simples do que parece.</p>
<p style="font-size:14px;color:#404040;line-height:1.6;margin:0 0 20px;">O cadastro do primeiro produto costuma levar <strong>menos de 10 minutos</strong>. Veja como:</p>
${stepsGrid}
<p style="font-size:14px;color:#404040;line-height:1.6;margin:20px 0 24px;">Pronto — sua loja já estará visível para compradores. Nosso guia de onboarding cobre cada etapa em detalhes e está disponível no painel.</p>
${buildCtaButton('Cadastrar meu primeiro produto', url)}
`;

  const subject = `${nome_seller}, sua loja está quase pronta`;

  const html = wrapEmailLayout({
    title: subject,
    preheader: 'Seu primeiro produto leva menos de 10 minutos.',
    categoryTag: 'Sua Loja',
    contentHtml,
    footerContext: 'seller',
    isMarketing: true,
  });

  const text = `${nome_seller}, sua loja está quase pronta

Vimos que você criou sua conta na Modify, mas ainda não cadastrou seu primeiro produto. Sabemos que dar o primeiro passo pode parecer trabalhoso — mas é mais simples do que parece.

O cadastro do primeiro produto costuma levar menos de 10 minutos:

1. Adicionar fotos e descrição
2. Configurar envio
3. Publicar e vender

Pronto — sua loja já estará visível para compradores.

Cadastrar meu primeiro produto: ${url}

Estamos aqui para ajudar no que precisar.`;

  return { subject, html, text };
}
