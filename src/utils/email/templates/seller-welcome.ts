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

/** URL pública do PDF de onboarding no Supabase Storage */
const ONBOARDING_PDF_URL = 'https://ubbihsxoyvkprmtaqile.supabase.co/storage/v1/object/public/Documentos/Onboarding_Modify.pdf';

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
<p style="font-size:20px;font-weight:700;color:#1a1a1a;margin:0 0 6px;">Bem-vindo à Modify, ${escapeHtml(nome_seller)}!</p>
<p style="font-size:13px;color:#666;margin:0 0 20px;">É um prazer ter você aqui. A Modify é um espaço feito para marcas como a sua encontrarem clientes que valorizam peças únicas e com história.</p>

<p style="font-size:14px;font-weight:600;color:#1a1a1a;margin:0 0 12px;">Para começar a vender, são só três passos:</p>
${stepsGrid}

<div style="background:#FDF5F0;border-radius:8px;padding:16px;margin:20px 0;">
  <p style="font-size:14px;font-weight:600;color:#1a1a1a;margin:0 0 6px;">Guia de Onboarding</p>
  <p style="font-size:13px;color:#666;line-height:1.5;margin:0 0 12px;">Preparamos um material completo com tudo o que você precisa saber para montar sua loja, cadastrar produtos e realizar suas primeiras vendas.</p>
  <a href="${ONBOARDING_PDF_URL}" style="font-size:13px;color:#B8885E;font-weight:600;text-decoration:underline;">Baixar Guia de Onboarding (PDF)</a>
</div>

<p style="font-size:13px;color:#666;line-height:1.5;margin:0 0 24px;">Qualquer dúvida, é só entrar em contato — estamos aqui para ajudar.</p>
${buildCtaButton('Acessar minha loja', url)}
`;

  const subject = `Bem-vindo à Modify, ${nome_seller}!`;

  const html = wrapEmailLayout({
    title: subject,
    preheader: '3 passos para sua loja ir ao ar + Guia de Onboarding.',
    categoryTag: 'Sua Loja',
    contentHtml,
    footerContext: 'seller',
    isMarketing: false,
  });

  const text = `Bem-vindo à Modify, ${nome_seller}!

É um prazer ter você aqui. A Modify é um espaço feito para marcas como a sua encontrarem clientes que valorizam peças únicas e com história.

Para começar a vender, são só três passos:

1. Cadastrar seus produtos
2. Configurar o frete
3. Sua loja vai ao ar

Guia de Onboarding (PDF):
Preparamos um material completo com tudo o que você precisa saber.
Baixar: ${ONBOARDING_PDF_URL}

Acessar minha loja: ${url}

Qualquer dúvida, é só entrar em contato — estamos aqui para ajudar.`;

  return { subject, html, text };
}
