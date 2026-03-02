/**
 * Template S17: Reengajamento — Sentimos sua falta (Seller)
 * Gatilho: Seller não acessou o painel há 30 dias (último login).
 * Envio: apenas 1 vez.
 */

import { wrapEmailLayout } from '../layout';

export interface SellerReengagementData {
  nome_seller: string;
  dashboardUrl?: string;
}

export interface SellerReengagementTemplate {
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

export function sellerReengagementTemplate(
  data: SellerReengagementData
): SellerReengagementTemplate {
  const { nome_seller, dashboardUrl } = data;
  const appUrl = import.meta.env?.VITE_APP_URL || 'https://www.modifybr.com';
  const url = dashboardUrl || `${appUrl}/seller/dashboard`;

  const contentHtml = `
    <h2>Olá, ${escapeHtml(nome_seller)}!</h2>
    <p>Faz um tempo que você não acessa sua loja na Modify. Sua marca continua publicada e visível para compradores — mas lojas ativas têm muito mais destaque.</p>
    <p><strong>O que você pode fazer agora:</strong></p>
    <ul>
      <li>Adicionar novos produtos para renovar sua vitrine.</li>
      <li>Atualizar fotos e descrições dos produtos existentes.</li>
      <li>Conferir se há mensagens ou pedidos pendentes.</li>
    </ul>
    <div style="text-align: center;">
      <a href="${url}" class="button">Acessar minha loja</a>
    </div>
    <p>Se você está enfrentando alguma dificuldade ou tem sugestões, adoraríamos ouvir. É só responder este e-mail.</p>
    <p>Equipe Modify</p>
  `;

  const html = wrapEmailLayout({
    title: 'Sua loja na Modify está te esperando',
    headerTitle: 'Sentimos sua falta',
    headerSubtitle: `${escapeHtml(nome_seller)}, sua loja está te esperando`,
    contentHtml,
  });

  return {
    subject: `${nome_seller}, sua loja na Modify está te esperando`,
    html,
    text: `
Olá, ${nome_seller}!

Faz um tempo que você não acessa sua loja na Modify. Sua marca continua publicada e visível para compradores — mas lojas ativas têm muito mais destaque.

O que você pode fazer agora:
- Adicionar novos produtos para renovar sua vitrine
- Atualizar fotos e descrições dos produtos existentes
- Conferir se há mensagens ou pedidos pendentes

Acessar minha loja: ${url}

Se você está enfrentando alguma dificuldade ou tem sugestões, é só responder este e-mail.

Equipe Modify
    `.trim(),
  };
}
