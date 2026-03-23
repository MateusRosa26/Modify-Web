/**
 * Template S15: Aviso de pagamento pendente do plano
 * Gatilho: Falha na cobrança da mensalidade do plano (Plus ou Pro).
 * Nota: Template pronto; gatilho (webhook falha de pagamento) será implementado no futuro.
 */

import { escapeHtml, sanitizeUrl } from '@utils/email/escape-html';
import {
  APP_URL,
  buildCtaButton,
  buildInfoGrid,
  wrapEmailLayout,
} from '@utils/email/layout';
import type { EmailTemplate } from '@utils/email/layout';

export interface SellerPaymentFailedData {
  nome_seller: string;
  nome_plano: string;
  mes_referencia: string;
  comissao_atual: string;
  paymentUrl?: string;
}

export function sellerPaymentFailedTemplate(data: SellerPaymentFailedData): EmailTemplate {
  const { nome_seller, nome_plano, mes_referencia, comissao_atual, paymentUrl } = data;
  const url = sanitizeUrl(paymentUrl || `${APP_URL}/seller/settings`);

  const infoGrid = buildInfoGrid([
    { label: 'Plano', value: nome_plano },
    { label: 'Mês de referência', value: mes_referencia },
    { label: 'Comissão atual', value: comissao_atual },
  ]);

  const contentHtml = `
<p style="font-size:20px;font-weight:700;color:#1a1a1a;margin:0 0 6px;">Pagamento não processado</p>
<p style="font-size:13px;color:#666;margin:0 0 20px;">Olá ${escapeHtml(nome_seller)}, não conseguimos processar o pagamento da mensalidade do plano abaixo:</p>
${infoGrid}
<p style="font-size:13px;font-weight:600;color:#404040;line-height:1.6;margin:20px 0 8px;">O que isso significa:</p>
<p style="font-size:13px;color:#404040;line-height:1.6;margin:0 0 16px;">Sua loja continua ativa, mas se o pagamento não for regularizado, seu plano poderá ser rebaixado para o plano Free — o que aumenta a comissão por venda de ${escapeHtml(comissao_atual)} para 15%.</p>
<p style="font-size:13px;color:#404040;line-height:1.6;margin:0 0 24px;">Acesse seu painel e atualize seu método de pagamento. A cobrança será tentada novamente automaticamente.</p>
${buildCtaButton('Atualizar pagamento', url, '#DC2626')}
<p style="font-size:12px;color:#a3a3a3;margin:20px 0 0 0;">Se você já resolveu ou se isso foi um engano, desconsidere este aviso.</p>
`;

  const subject = 'Pagamento pendente do seu plano Modify';

  const html = wrapEmailLayout({
    title: subject,
    preheader: 'Atualize seu pagamento para manter seu plano.',
    categoryTag: 'Pagamento',
    badge: { text: 'URGENTE', bgColor: '#FFF3E0', textColor: '#E65100' },
    ctaColor: '#DC2626',
    contentHtml,
    footerContext: 'seller',
    isMarketing: false,
  });

  const text = `Pagamento pendente do seu plano Modify

Olá, ${nome_seller}. Não conseguimos processar o pagamento da mensalidade do plano abaixo:

Plano: ${nome_plano}
Mês de referência: ${mes_referencia}
Comissão atual: ${comissao_atual}

O que isso significa:
Sua loja continua ativa, mas se o pagamento não for regularizado, seu plano poderá ser rebaixado para o plano Free — o que aumenta a comissão por venda de ${comissao_atual} para 15%.

Acesse seu painel e atualize seu método de pagamento. A cobrança será tentada novamente automaticamente.

Atualizar pagamento: ${url}

Se você já resolveu ou se isso foi um engano, desconsidere este aviso.`;

  return { subject, html, text };
}
