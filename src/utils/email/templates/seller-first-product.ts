/**
 * Template S5: Parabéns — Primeiro produto cadastrado!
 * Gatilho: Seller cadastrou e publicou o primeiro produto (status = ACTIVE).
 * Disparar apenas uma vez por seller.
 */

import { wrapEmailLayout } from '../layout';

export interface SellerFirstProductData {
  nome_seller: string;
  addProductUrl?: string;
}

export interface SellerFirstProductTemplate {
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

export function sellerFirstProductTemplate(
  data: SellerFirstProductData
): SellerFirstProductTemplate {
  const { nome_seller, addProductUrl } = data;
  const appUrl = import.meta.env?.VITE_APP_URL || 'https://www.modifybr.com';
  const url = addProductUrl || `${appUrl}/seller/products/new`;

  const contentHtml = `
    <h2>Olá, ${escapeHtml(nome_seller)}!</h2>
    <p>Seu primeiro produto já está publicado e visível para compradores na Modify. Esse é um grande passo!</p>
    <p><strong>Dicas para aumentar suas chances de venda:</strong></p>
    <ul>
      <li><strong>Fotos de qualidade:</strong> use fundo neutro, boa iluminação e mostre detalhes da peça. Pelo menos 3 fotos por produto fazem diferença.</li>
      <li><strong>Descrições completas:</strong> inclua material, medidas, instruções de cuidado e o que torna a peça especial.</li>
      <li><strong>Mais variedade:</strong> lojas com 5 ou mais produtos têm muito mais visibilidade. Quanto mais produtos, mais oportunidades de venda.</li>
    </ul>
    <div style="text-align: center;">
      <a href="${url}" class="button">Cadastrar mais produtos</a>
    </div>
    <p>Continue assim. Estamos torcendo pelo sucesso da sua marca.</p>
    <p>Equipe Modify</p>
  `;

  const html = wrapEmailLayout({
    title: 'Sua loja na Modify está no ar',
    headerTitle: 'Sua loja está no ar!',
    headerSubtitle: 'Primeiro produto publicado',
    contentHtml,
  });

  return {
    subject: `Sua loja na Modify está no ar, ${nome_seller}!`,
    html,
    text: `
Olá, ${nome_seller}!

Seu primeiro produto já está publicado e visível para compradores na Modify. Esse é um grande passo!

Dicas para aumentar suas chances de venda:
- Fotos de qualidade: use fundo neutro, boa iluminação e mostre detalhes da peça. Pelo menos 3 fotos por produto fazem diferença.
- Descrições completas: inclua material, medidas, instruções de cuidado e o que torna a peça especial.
- Mais variedade: lojas com 5 ou mais produtos têm muito mais visibilidade. Quanto mais produtos, mais oportunidades de venda.

Cadastrar mais produtos: ${url}

Continue assim. Estamos torcendo pelo sucesso da sua marca.

Equipe Modify
    `.trim(),
  };
}
