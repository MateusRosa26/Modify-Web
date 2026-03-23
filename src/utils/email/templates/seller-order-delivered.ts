/**
 * Template S12: Pedido entregue com sucesso
 * Gatilho: Webhook Melhor Envio — status entregue.
 */

import { escapeHtml, sanitizeUrl } from '@utils/email/escape-html';
import {
  APP_URL,
  EmailTemplate,
  buildCtaButton,
  buildInfoGrid,
  wrapEmailLayout,
} from '@utils/email/layout';

export interface SellerOrderDeliveredData {
  nome_seller: string;
  numero_pedido: string;
  nome_cliente: string;
  data_entrega: string;
  salesUrl?: string;
}

export function sellerOrderDeliveredTemplate(data: SellerOrderDeliveredData): EmailTemplate {
  const { nome_seller, numero_pedido, nome_cliente, data_entrega, salesUrl } = data;
  const url = sanitizeUrl(salesUrl || `${APP_URL}/area-do-vendedor`);

  const infoGrid = buildInfoGrid([
    { label: 'Pedido', value: `#${numero_pedido}` },
    { label: 'Cliente', value: nome_cliente },
    { label: 'Data de entrega', value: data_entrega },
  ]);

  const contentHtml = `
<p style="font-size:22px;font-weight:700;color:#1a1a1a;margin:0 0 12px;">Pedido #${escapeHtml(numero_pedido)} entregue!</p>
<p style="font-size:14px;color:#404040;line-height:1.6;margin:0 0 20px;">Olá, ${escapeHtml(nome_seller)}! O pedido abaixo foi entregue com sucesso ao cliente. Mais uma venda concluída na Modify!</p>
${infoGrid}
<p style="font-size:14px;color:#404040;line-height:1.6;margin:20px 0 24px;">O cliente receberá um convite para avaliar a compra. Boas avaliações ajudam sua loja a ganhar mais destaque na plataforma.</p>
${buildCtaButton('Ver minhas vendas', url)}
`;

  const subject = `Pedido #${numero_pedido} entregue!`;

  const html = wrapEmailLayout({
    title: subject,
    preheader: `Pedido #${numero_pedido} entregue ao cliente.`,
    categoryTag: 'Vendas',
    badge: { text: 'ENTREGUE', bgColor: '#E8F5E9', textColor: '#2E7D32' },
    contentHtml,
    footerContext: 'seller',
    isMarketing: false,
  });

  const text = `Pedido #${numero_pedido} entregue!

Olá, ${nome_seller}! O pedido abaixo foi entregue com sucesso ao cliente.

Pedido: #${numero_pedido}
Cliente: ${nome_cliente}
Data de entrega: ${data_entrega}

O cliente receberá um convite para avaliar a compra. Boas avaliações ajudam sua loja a ganhar mais destaque na plataforma.

Ver minhas vendas: ${url}

Equipe Modify`;

  return { subject, html, text };
}
