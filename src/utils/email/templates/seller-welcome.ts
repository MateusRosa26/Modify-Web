/**
 * Template S3: Welcome Seller + Próximos Passos
 * Gatilho: seller verificou o e-mail com sucesso.
 * Enviar apenas se seller ainda não tiver cadastrado nenhum produto.
 */

import { wrapEmailLayout } from '../layout';

export interface SellerWelcomeEmailData {
  nome_seller: string;
  dashboardUrl?: string;
}

export interface SellerWelcomeEmailTemplate {
  subject: string;
  html: string;
  text: string;
}

export function sellerWelcomeTemplate(data: SellerWelcomeEmailData): SellerWelcomeEmailTemplate {
  const { nome_seller, dashboardUrl } = data;
  const url = dashboardUrl || `${import.meta.env?.VITE_APP_URL || 'https://www.modifybr.com.br'}/seller/dashboard`;

  const contentHtml = `
    <h2>Olá, ${nome_seller}!</h2>
    <p>Que bom ter você com a gente. A Modify é um espaço feito para marcas independentes como a sua encontrarem clientes que valorizam peças únicas e com história.</p>
    <p>Para sua loja começar a vender, você precisa:</p>
    <ol>
      <li>Cadastrar seus produtos com fotos e descrições</li>
      <li>Configurar suas opções de envio</li>
      <li>Revisar os dados da sua loja</li>
    </ol>
    <p>Preparamos um guia completo para te ajudar nesse processo. Ele está disponível no seu painel.</p>
    <div style="text-align: center;">
      <a href="${url}" class="button">Acessar minha loja</a>
    </div>
    <p>Se tiver qualquer dúvida, é só responder este e-mail ou abrir um ticket pelo painel.</p>
  `;

  const html = wrapEmailLayout({
    title: 'Bem-vindo à Modify',
    headerTitle: 'Bem-vindo! Veja como começar',
    headerSubtitle: 'Bem-vindo à Modify',
    contentHtml,
  });

  return {
    subject: `Bem-vindo à Modify, ${nome_seller}! Veja como começar`,
    html,
    text: `
Olá, ${nome_seller}!

Que bom ter você com a gente. A Modify é um espaço feito para marcas independentes como a sua encontrarem clientes que valorizam peças únicas e com história.

Para sua loja começar a vender, você precisa:
1. Cadastrar seus produtos com fotos e descrições
2. Configurar suas opções de envio
3. Revisar os dados da sua loja

Preparamos um guia completo para te ajudar nesse processo. Ele está disponível no seu painel.

Acesse: ${url}

Se tiver qualquer dúvida, é só responder este e-mail ou abrir um ticket pelo painel.

Equipe Modify
    `.trim(),
  };
}
