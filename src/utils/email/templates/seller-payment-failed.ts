/**
 * Template S15: Aviso de pagamento pendente do plano
 * Gatilho: Falha na cobrança da mensalidade do plano (Plus ou Pro).
 * Nota: Template pronto; gatilho (webhook falha de pagamento) será implementado no futuro.
 */

import { wrapEmailLayout } from '../layout';

export interface SellerPaymentFailedData {
  nome_seller: string;
  nome_plano: string;
  mes_referencia: string;
  comissao_atual: string;
  paymentUrl?: string;
}

export interface SellerPaymentFailedTemplate {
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

export function sellerPaymentFailedTemplate(
  data: SellerPaymentFailedData
): SellerPaymentFailedTemplate {
  const { nome_seller, nome_plano, mes_referencia, comissao_atual, paymentUrl } = data;
  const appUrl = import.meta.env?.VITE_APP_URL || 'https://www.modifybr.com';
  const url = paymentUrl || `${appUrl}/seller/settings`; // Ajustar para rota de pagamento quando existir

  const contentHtml = `
    <h2>Olá, ${escapeHtml(nome_seller)}.</h2>
    <p>Não conseguimos processar o pagamento da mensalidade do seu plano ${escapeHtml(nome_plano)} referente a ${escapeHtml(mes_referencia)}.</p>
    <p><strong>O que isso significa:</strong></p>
    <p>Sua loja continua ativa, mas se o pagamento não for regularizado, seu plano poderá ser alterado para o plano Free, o que aumenta a comissão por venda de ${escapeHtml(comissao_atual)} para 15%.</p>
    <p><strong>Como resolver:</strong></p>
    <p>Acesse seu painel e atualize seu método de pagamento. A cobrança será tentada novamente automaticamente.</p>
    <div style="text-align: center;">
      <a href="${url}" class="button">Atualizar pagamento</a>
    </div>
    <p>Se você já resolveu ou se isso foi um engano, desconsidere este aviso. Em caso de dúvidas, entre em contato conosco.</p>
    <p>Equipe Modify</p>
  `;

  const html = wrapEmailLayout({
    title: 'Atenção: pagamento do seu plano Modify',
    headerTitle: 'Pagamento pendente',
    headerSubtitle: 'Atualize seu método de pagamento',
    contentHtml,
    accentColor: '#DC2626',
  });

  return {
    subject: 'Atenção: não conseguimos processar o pagamento do seu plano Modify',
    html,
    text: `
Olá, ${nome_seller}.

Não conseguimos processar o pagamento da mensalidade do seu plano ${nome_plano} referente a ${mes_referencia}.

O que isso significa:
Sua loja continua ativa, mas se o pagamento não for regularizado, seu plano poderá ser alterado para o plano Free, o que aumenta a comissão por venda de ${comissao_atual} para 15%.

Como resolver:
Acesse seu painel e atualize seu método de pagamento. A cobrança será tentada novamente automaticamente.

Atualizar pagamento: ${url}

Se você já resolveu ou se isso foi um engano, desconsidere este aviso. Em caso de dúvidas, entre em contato conosco.

Equipe Modify
    `.trim(),
  };
}
