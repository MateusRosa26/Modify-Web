/**
 * Template S3: Welcome Seller + Próximos Passos
 * Gatilho: seller verificou o e-mail com sucesso.
 * Enviar apenas se seller ainda não tiver cadastrado nenhum produto.
 */

import { escapeHtml, sanitizeUrl } from '@utils/email/escape-html';
import {
  APP_URL,
  buildCtaButton,
  buildInfoGrid,
  wrapEmailLayout,
} from '@utils/email/layout';
import type { EmailTemplate } from '@utils/email/layout';

export interface SellerWelcomeEmailData {
  nome_seller: string;
  dashboardUrl?: string;
}

export function sellerWelcomeTemplate(data: SellerWelcomeEmailData): EmailTemplate {
  const { nome_seller, dashboardUrl } = data;
  const url = sanitizeUrl(dashboardUrl || `${APP_URL}/area-do-vendedor`);

  const stepsGrid = buildInfoGrid([
    { label: 'Passo 1', value: 'Cadastrar seus produtos' },
    { label: 'Passo 2', value: 'Configurar o frete' },
    { label: 'Passo 3', value: 'Sua loja vai ao ar' },
  ]);

  const contentHtml = `
<p style="font-size:22px;font-weight:700;color:#1a1a1a;margin:0 0 12px;">Bem-vindo à Modify, ${escapeHtml(nome_seller)}!</p>
<p style="font-size:14px;color:#404040;line-height:1.6;margin:0 0 16px;">É um prazer ter você aqui. A Modify é um espaço feito para marcas independentes como a sua encontrarem clientes que valorizam peças únicas e com história.</p>
<p style="font-size:14px;color:#404040;line-height:1.6;margin:0 0 20px;">Sua loja está criada. Para começar a vender, siga estes três passos:</p>
${stepsGrid}
<p style="font-size:14px;color:#404040;line-height:1.6;margin:20px 0 24px;">Preparamos um guia completo no seu painel para te ajudar em cada etapa. Qualquer dúvida, é só entrar em contato — estamos aqui.</p>
${buildCtaButton('Acessar minha loja', url)}
`;

  const subject = `Bem-vindo à Modify, ${nome_seller}!`;

  const html = wrapEmailLayout({
    title: subject,
    preheader: '3 passos para colocar sua loja no ar.',
    categoryTag: 'Sua Loja',
    contentHtml,
    footerContext: 'seller',
    isMarketing: false,
  });

  const text = `Bem-vindo à Modify, ${nome_seller}!

É um prazer ter você aqui. A Modify é um espaço feito para marcas independentes como a sua encontrarem clientes que valorizam peças únicas e com história.

Sua loja está criada. Para começar a vender, siga estes três passos:

1. Cadastrar seus produtos
2. Configurar o frete
3. Sua loja vai ao ar

Preparamos um guia completo no seu painel para te ajudar em cada etapa.

Acessar minha loja: ${url}

Qualquer dúvida, é só entrar em contato.`;

  return { subject, html, text };
}
