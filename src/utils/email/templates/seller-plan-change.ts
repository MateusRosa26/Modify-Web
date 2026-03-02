/**
 * Template S14: Confirmação de mudança de plano
 * Gatilho: Seller alterou o plano na plataforma (upgrade ou downgrade).
 * Nota: Hoje a mudança é manual no banco; gatilho será conectado quando houver fluxo via painel/API.
 */

import { wrapEmailLayout } from '../layout';

export interface SellerPlanChangeData {
  nome_seller: string;
  nome_plano_anterior: string;
  nome_plano_novo: string;
  comissao_novo_plano: string;
  mensalidade_novo_plano: string;
  planUrl?: string;
}

export interface SellerPlanChangeTemplate {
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

export function sellerPlanChangeTemplate(
  data: SellerPlanChangeData
): SellerPlanChangeTemplate {
  const {
    nome_seller,
    nome_plano_anterior,
    nome_plano_novo,
    comissao_novo_plano,
    mensalidade_novo_plano,
    planUrl,
  } = data;
  const appUrl = import.meta.env?.VITE_APP_URL || 'https://www.modifybr.com';
  const url = planUrl || `${appUrl}/seller/settings`; // Ajustar para rota de plano quando existir

  const contentHtml = `
    <h2>Olá, ${escapeHtml(nome_seller)}!</h2>
    <p>Confirmamos a alteração do seu plano na Modify.</p>
    <div style="background:#e5e7eb;padding:15px;border-radius:6px;margin:16px 0;">
      <p style="margin:8px 0;"><strong>Detalhes da mudança:</strong></p>
      <p style="margin:8px 0;">Plano anterior: ${escapeHtml(nome_plano_anterior)}</p>
      <p style="margin:8px 0;">Novo plano: ${escapeHtml(nome_plano_novo)}</p>
      <p style="margin:8px 0;">Comissão por venda: ${escapeHtml(comissao_novo_plano)}</p>
      <p style="margin:8px 0;">Mensalidade: ${escapeHtml(mensalidade_novo_plano)}</p>
    </div>
    <p>As novas condições já estão ativas na sua conta. Você pode consultar os detalhes do seu plano a qualquer momento pelo painel.</p>
    <div style="text-align: center;">
      <a href="${url}" class="button">Ver meu plano</a>
    </div>
    <p>Se tiver qualquer dúvida sobre a mudança, estamos à disposição.</p>
    <p>Equipe Modify</p>
  `;

  const html = wrapEmailLayout({
    title: `Plano atualizado: ${nome_plano_novo} na Modify`,
    headerTitle: 'Plano atualizado',
    headerSubtitle: `${escapeHtml(nome_plano_novo)} na Modify`,
    contentHtml,
  });

  return {
    subject: `Plano atualizado: ${nome_plano_novo} na Modify`,
    html,
    text: `
Olá, ${nome_seller}!

Confirmamos a alteração do seu plano na Modify.

Detalhes da mudança:
Plano anterior: ${nome_plano_anterior}
Novo plano: ${nome_plano_novo}
Comissão por venda: ${comissao_novo_plano}
Mensalidade: ${mensalidade_novo_plano}

As novas condições já estão ativas na sua conta. Você pode consultar os detalhes do seu plano a qualquer momento pelo painel.

Ver meu plano: ${url}

Se tiver qualquer dúvida sobre a mudança, estamos à disposição.

Equipe Modify
    `.trim(),
  };
}
