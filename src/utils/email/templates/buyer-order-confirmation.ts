/**
 * Template B4: Confirmação de Pedido para o comprador
 * Gatilho: Pagamento aprovado pelo Mercado Pago (mesmo trigger que S6).
 */

import { wrapEmailLayout } from '../layout';

export interface BuyerOrderConfirmationItem {
  productName: string;
  quantity: number;
  size?: string;
  color?: string;
}

export interface BuyerOrderConfirmationEmailData {
  nome_cliente: string;
  numero_pedido: string;
  nome_marca: string;
  valor_total: string;
  endereco_entrega: string;
  trackOrderUrl?: string;
  /** Lista de itens (nome, quantidade, tamanho, cor). Se não informado, não exibe bloco de itens. */
  items?: BuyerOrderConfirmationItem[];
  /** Fallback quando items não é informado (compatibilidade). */
  nome_produto?: string;
}

export interface BuyerOrderConfirmationEmailTemplate {
  subject: string;
  html: string;
  text: string;
}

function buildItemsHtml(items: BuyerOrderConfirmationItem[]): string {
  if (!items?.length) return '';
  const rows = items
    .map(
      (i) =>
        `<tr>
          <td style="padding:8px;border-bottom:1px solid #e5e7eb;">${escapeHtml(i.productName)}</td>
          <td style="padding:8px;border-bottom:1px solid #e5e7eb;">${i.quantity}</td>
          <td style="padding:8px;border-bottom:1px solid #e5e7eb;">${escapeHtml(i.size ?? '—')}</td>
          <td style="padding:8px;border-bottom:1px solid #e5e7eb;">${escapeHtml(i.color ?? '—')}</td>
        </tr>`
    )
    .join('');
  return `
    <p><strong>Itens do pedido:</strong></p>
    <table style="width:100%;border-collapse:collapse;margin:8px 0 16px 0;background:#e5e7eb;border-radius:6px;overflow:hidden;">
      <thead>
        <tr style="background:#d1d5db;">
          <th style="padding:10px;text-align:left;">Produto</th>
          <th style="padding:10px;text-align:center;">Qtd</th>
          <th style="padding:10px;text-align:left;">Tamanho</th>
          <th style="padding:10px;text-align:left;">Cor</th>
        </tr>
      </thead>
      <tbody>${rows}</tbody>
    </table>`;
}

function buildItemsText(items: BuyerOrderConfirmationItem[]): string {
  if (!items?.length) return '';
  return (
    'Itens do pedido:\n' +
    items
      .map(
        (i) =>
          `- ${i.productName} | Qtd: ${i.quantity}${i.size ? ` | Tamanho: ${i.size}` : ''}${i.color ? ` | Cor: ${i.color}` : ''}`
      )
      .join('\n') +
    '\n\n'
  );
}

const escapeHtml = (s: string) =>
  String(s ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');

export function buyerOrderConfirmationTemplate(data: BuyerOrderConfirmationEmailData): BuyerOrderConfirmationEmailTemplate {
  const {
    nome_cliente,
    numero_pedido,
    nome_marca,
    valor_total,
    endereco_entrega,
    trackOrderUrl,
    items,
    nome_produto,
  } = data;
  const appUrl = import.meta.env?.VITE_APP_URL || 'https://www.modifybr.com';
  const url = trackOrderUrl || `${appUrl}/user/orders`;

  const itemsBlock = items?.length ? buildItemsHtml(items) : '';
  const produtoFallback = !items?.length && nome_produto ? `<p><strong>Produto(s):</strong> ${escapeHtml(nome_produto)}</p>` : '';

  const contentHtml = `
    <h2>Olá, ${escapeHtml(nome_cliente)}!</h2>
    <p>Seu pedido foi confirmado com sucesso. Aqui está o resumo:</p>
    <div class="order-info" style="background:#e5e7eb;padding:15px;border-radius:6px;margin:16px 0;">
      <p><strong>Pedido:</strong> #${escapeHtml(numero_pedido)}</p>
      ${produtoFallback}
      <p><strong>Marca:</strong> ${escapeHtml(nome_marca)}</p>
      <p><strong>Valor total:</strong> R$ ${escapeHtml(valor_total)}</p>
      <p><strong>Endereço de entrega:</strong><br>${escapeHtml(endereco_entrega).replace(/\n/g, '<br>')}</p>
    </div>
    ${itemsBlock}
    <p><strong>O que acontece agora?</strong></p>
    <ol>
      <li>O vendedor vai preparar e enviar seu pedido.</li>
      <li>Quando o pedido for enviado, você receberá o código de rastreio.</li>
    </ol>
    <div style="text-align: center;">
      <a href="${url}" class="button">Acompanhar meu pedido</a>
    </div>
    <p>Obrigado por escolher a Modify e apoiar marcas independentes.</p>
  `;

  const html = wrapEmailLayout({
    title: `Pedido #${numero_pedido} confirmado`,
    headerTitle: 'Pedido confirmado!',
    headerSubtitle: `Sua compra na Modify — #${numero_pedido}`,
    contentHtml,
    customStyles: '.order-info p { margin: 8px 0; }',
  });

  const itemsTextBlock = items?.length ? buildItemsText(items) : '';
  const produtoTextFallback = !items?.length && nome_produto ? `Produto(s): ${nome_produto}\n` : '';
  const text = `
Olá, ${nome_cliente}!

Seu pedido foi confirmado com sucesso. Aqui está o resumo:

Pedido: #${numero_pedido}
${produtoTextFallback}Marca: ${nome_marca}
Valor total: R$ ${valor_total}
Endereço de entrega: ${endereco_entrega}
${itemsTextBlock}O que acontece agora?
1. O vendedor vai preparar e enviar seu pedido.
2. Quando o pedido for enviado, você receberá o código de rastreio.

Acompanhar pedido: ${url}

Obrigado por escolher a Modify e apoiar marcas independentes.

Equipe Modify
  `.trim();

  return {
    subject: `Pedido confirmado! Sua compra na Modify — #${numero_pedido}`,
    html,
    text,
  };
}
