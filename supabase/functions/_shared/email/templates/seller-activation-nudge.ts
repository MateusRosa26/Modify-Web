/**
 * Template S4: Nudge de ativação — Sua loja está quase pronta
 * Gatilho: Seller verificou e-mail há 3 dias e não cadastrou nenhum produto.
 * Envio: apenas 1 vez na vida por seller.
 */

import { escapeHtml, sanitizeUrl } from '../escape-html.ts';
import {
  APP_URL,
  buildCtaButton,
  buildInfoGrid,
  wrapEmailLayout,
} from '../layout.ts';
import type { EmailTemplate } from '../layout.ts';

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
<p style="font-size:14px;color:#404040;line-height:1.6;margin:20px 0 0;">Pronto — sua loja já estará visível para compradores.</p>

<div style="background:#FDF5F0;border-radius:8px;padding:16px;margin:16px 0 24px 0;">
  <p style="font-size:14px;font-weight:600;color:#1a1a1a;margin:0 0 6px;">Precisa de ajuda?</p>
  <p style="font-size:13px;color:#666;line-height:1.5;margin:0 0 12px;">Preparamos um guia completo com o passo a passo para cadastrar produtos, configurar frete e fazer suas primeiras vendas.</p>
  <a href="https://ubbihsxoyvkprmtaqile.supabase.co/storage/v1/object/public/Documentos/Onboarding_Modify.pdf" style="font-size:13px;color:#B8885E;font-weight:600;text-decoration:underline;">Baixar Guia de Onboarding (PDF)</a>
</div>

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

Precisa de ajuda? Baixe nosso Guia de Onboarding com o passo a passo completo:
https://ubbihsxoyvkprmtaqile.supabase.co/storage/v1/object/public/Documentos/Onboarding_Modify.pdf

Cadastrar meu primeiro produto: ${url}

Estamos aqui para ajudar no que precisar.`;

  return { subject, html, text };
}
