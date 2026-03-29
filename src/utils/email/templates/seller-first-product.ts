/**
 * Template S5: Parabéns — Primeiro produto cadastrado!
 * Gatilho: Seller cadastrou e publicou o primeiro produto (status = ACTIVE).
 * Disparar apenas uma vez por seller.
 */

import { escapeHtml, sanitizeUrl } from '@utils/email/escape-html';
import {
  APP_URL,
  buildCtaButton,
  buildInfoGrid,
  wrapEmailLayout,
} from '@utils/email/layout';
import type { EmailTemplate } from '@utils/email/layout';

export interface SellerFirstProductData {
  nome_seller: string;
  addProductUrl?: string;
}

export function sellerFirstProductTemplate(data: SellerFirstProductData): EmailTemplate {
  const { nome_seller, addProductUrl } = data;
  const url = sanitizeUrl(addProductUrl || `${APP_URL}/vendedor/produtos/novo`);

  const tipsGrid = buildInfoGrid([
    { label: 'Fotos', value: 'Fundo neutro e boa iluminação — pelo menos 3 fotos por produto' },
    { label: 'Descrição', value: 'Material, medidas, cuidados e o que torna a peça especial' },
    { label: 'Variedade', value: 'Lojas com 5+ produtos têm muito mais visibilidade' },
  ]);

  const contentHtml = `
<p style="font-size:20px;font-weight:700;color:#1a1a1a;margin:0 0 6px;">Sua loja está no ar!</p>
<p style="font-size:13px;color:#666;margin:0 0 16px;">Parabéns ${escapeHtml(nome_seller)}! Seu primeiro produto já está publicado e visível para compradores na Modify.</p>
<p style="font-size:14px;font-weight:600;color:#1a1a1a;margin:0 0 12px;">Dicas para aumentar suas vendas:</p>
${tipsGrid}
<p style="font-size:14px;color:#404040;line-height:1.6;margin:20px 0 24px;">Continue cadastrando produtos e construindo sua vitrine. Estamos torcendo pelo sucesso da sua marca.</p>
${buildCtaButton('Cadastrar mais produtos', url)}
`;

  const subject = `Sua loja está no ar, ${nome_seller}!`;

  const html = wrapEmailLayout({
    title: subject,
    preheader: 'Dicas para aumentar suas vendas na Modify.',
    categoryTag: 'Sua Loja',
    contentHtml,
    footerContext: 'seller',
    isMarketing: true,
  });

  const text = `Sua loja está no ar, ${nome_seller}!

Seu primeiro produto já está publicado e visível para compradores na Modify. Esse é um grande passo — parabéns!

Dicas para aumentar suas vendas:

- Fotos: fundo neutro e boa iluminação — pelo menos 3 fotos por produto.
- Descrição: material, medidas, cuidados e o que torna a peça especial.
- Variedade: lojas com 5 ou mais produtos têm muito mais visibilidade.

Continue cadastrando produtos e construindo sua vitrine.

Cadastrar mais produtos: ${url}

Estamos torcendo pelo sucesso da sua marca.`;

  return { subject, html, text };
}
