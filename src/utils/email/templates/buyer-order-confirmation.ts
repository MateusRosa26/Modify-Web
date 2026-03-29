/**
 * Template B4: Confirmação de Pedido para o comprador
 * Gatilho: Pagamento aprovado pelo Mercado Pago (mesmo trigger que S6).
 */

import { escapeHtml } from '@utils/email/escape-html';
import { wrapEmailLayout, buildCtaButton, buildInfoGrid, APP_URL } from '@utils/email/layout';
import type { EmailTemplate } from '@utils/email/layout';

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

function buildItemsHtml(items: BuyerOrderConfirmationItem[]): string {
  if (!items?.length) return '';
  const displayItems = items.slice(0, 5);
  const rows = displayItems
    .map(
      (i) =>
        `<tr>
          <td style="padding:8px 6px;border-bottom:1px solid #f0f0f0;font-size:12px;color:#1a1a1a;">${escapeHtml(i.productName)}</td>
          <td style="padding:8px 6px;border-bottom:1px solid #f0f0f0;font-size:12px;color:#1a1a1a;text-align:center;">${i.quantity}</td>
          <td style="padding:8px 6px;border-bottom:1px solid #f0f0f0;font-size:12px;color:#1a1a1a;">${escapeHtml(i.size ?? '—')}</td>
          <td style="padding:8px 6px;border-bottom:1px solid #f0f0f0;font-size:12px;color:#1a1a1a;">${escapeHtml(i.color ?? '—')}</td>
        </tr>`
    )
    .join('');
  return `
<p style="font-size:12px;font-weight:600;color:#1a1a1a;margin:20px 0 8px 0;">Itens do pedido:</p>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="border-collapse:collapse;border:1px solid #f0f0f0;border-radius:8px;overflow:hidden;">
  <thead>
    <tr style="background:#f9f9f9;">
      <th style="padding:8px 6px;text-align:left;font-size:10px;color:#737373;text-transform:uppercase;letter-spacing:1px;font-weight:600;">Produto</th>
      <th style="padding:8px 6px;text-align:center;font-size:10px;color:#737373;text-transform:uppercase;letter-spacing:1px;font-weight:600;">Qtd</th>
      <th style="padding:8px 6px;text-align:left;font-size:10px;color:#737373;text-transform:uppercase;letter-spacing:1px;font-weight:600;">Tamanho</th>
      <th style="padding:8px 6px;text-align:left;font-size:10px;color:#737373;text-transform:uppercase;letter-spacing:1px;font-weight:600;">Cor</th>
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
      .slice(0, 5)
      .map(
        (i) =>
          `- ${i.productName} | Qtd: ${i.quantity}${i.size ? ` | Tamanho: ${i.size}` : ''}${i.color ? ` | Cor: ${i.color}` : ''}`
      )
      .join('\n') +
    '\n\n'
  );
}

export function buyerOrderConfirmationTemplate(data: BuyerOrderConfirmationEmailData): EmailTemplate {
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

  const url = trackOrderUrl || `${APP_URL}/minha-conta/pedidos`;

  const itemsBlock = items?.length ? buildItemsHtml(items) : '';
  const produtoFallback =
    !items?.length && nome_produto
      ? `<p style="font-size:13px;color:#1a1a1a;margin:0 0 8px 0;"><strong>Produto(s):</strong> ${escapeHtml(nome_produto)}</p>`
      : '';

  const infoGrid = buildInfoGrid([
    { label: 'Pedido', value: `#${numero_pedido}` },
    { label: 'Marca', value: nome_marca },
    { label: 'Valor total', value: escapeHtml(valor_total) },
  ]);

  // Junta endereço em 2 linhas: "Rua, Num — Bairro" + "Cidade — CEP"
  const addressParts = endereco_entrega.split('\n').map(p => p.trim()).filter(Boolean);
  let addressFormatted: string;
  if (addressParts.length >= 4) {
    addressFormatted = `${escapeHtml(addressParts[0])} — ${escapeHtml(addressParts[1])}<br>${escapeHtml(addressParts[2])} — ${escapeHtml(addressParts[3])}`;
  } else if (addressParts.length >= 2) {
    addressFormatted = `${escapeHtml(addressParts[0])}<br>${escapeHtml(addressParts.slice(1).join(' — '))}`;
  } else {
    addressFormatted = escapeHtml(endereco_entrega);
  }

  const addressBlock = `<div style="background:#f9f9f9;border-radius:8px;padding:12px;margin:4px 0 16px 0;">
  <div style="font-size:9px;color:#737373;text-transform:uppercase;letter-spacing:1px;">Endereço de entrega</div>
  <div style="font-size:12px;font-weight:600;color:#1a1a1a;margin-top:4px;line-height:1.5;">${addressFormatted}</div>
</div>`;

  const contentHtml = `
<div style="text-align:center;margin:0 0 24px 0;">
  <p style="font-size:20px;font-weight:700;color:#1a1a1a;margin:0 0 6px;">Pedido confirmado!</p>
  <p style="font-size:13px;color:#666;margin:0;">Olá ${escapeHtml(nome_cliente)}, seu pedido foi confirmado com sucesso.</p>
</div>

${infoGrid}
${addressBlock}
${produtoFallback}
${itemsBlock}

<p style="font-size:13px;font-weight:600;color:#1a1a1a;margin:20px 0 8px 0;">O que acontece agora?</p>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin:0 0 24px 0;">
  <tr>
    <td style="padding:4px 0;">
      <table role="presentation" cellpadding="0" cellspacing="0" border="0" width="100%">
        <tr>
          <td width="24" valign="top" style="font-size:13px;color:#e6a57e;font-weight:700;padding-top:2px;">1.</td>
          <td style="font-size:13px;color:#404040;line-height:1.6;">O vendedor vai preparar e enviar seu pedido.</td>
        </tr>
      </table>
    </td>
  </tr>
  <tr>
    <td style="padding:4px 0;">
      <table role="presentation" cellpadding="0" cellspacing="0" border="0" width="100%">
        <tr>
          <td width="24" valign="top" style="font-size:13px;color:#e6a57e;font-weight:700;padding-top:2px;">2.</td>
          <td style="font-size:13px;color:#404040;line-height:1.6;">Quando for enviado, você receberá o código de rastreio por email.</td>
        </tr>
      </table>
    </td>
  </tr>
</table>

<div style="text-align:center;margin:0 0 16px 0;">
  ${buildCtaButton('Acompanhar pedido', url)}
</div>
<p style="font-size:12px;color:#737373;text-align:center;margin:0;">Obrigado por escolher a Modify e apoiar marcas autorais.</p>`;

  const html = wrapEmailLayout({
    title: `Pedido #${numero_pedido} confirmado`,
    preheader: `Pedido #${numero_pedido} confirmado. A marca já está preparando.`,
    categoryTag: 'Pedido',
    badge: { text: 'CONFIRMADO', bgColor: '#E8F5E9', textColor: '#2E7D32' },
    contentHtml,
    footerContext: 'buyer',
    isMarketing: false,
  });

  const itemsTextBlock = items?.length ? buildItemsText(items) : '';
  const produtoTextFallback = !items?.length && nome_produto ? `Produto(s): ${nome_produto}\n` : '';

  const text = `Olá, ${nome_cliente}!

Pedido #${numero_pedido} confirmado. A marca já está preparando.

Pedido: #${numero_pedido}
Marca: ${nome_marca}
Valor total: ${valor_total}
Endereço de entrega: ${endereco_entrega}
${produtoTextFallback}
${itemsTextBlock}O que acontece agora?
1. O vendedor vai preparar e enviar seu pedido.
2. Quando o pedido for enviado, você receberá o código de rastreio.

Acompanhar pedido: ${url}

Obrigado por escolher a Modify e apoiar marcas autorais.`;

  return {
    subject: `Pedido #${numero_pedido} confirmado!`,
    html,
    text,
  };
}
