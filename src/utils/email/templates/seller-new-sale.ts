/**
 * Template de email para notificação de nova venda ao vendedor (usa layout base)
 */

import { escapeHtml, sanitizeUrl } from '@utils/email/escape-html';
import { wrapEmailLayout, buildCtaButton, buildInfoGrid, APP_URL } from '@utils/email/layout';
import type { EmailTemplate } from '@utils/email/layout';

export interface SellerNewSaleEmailData {
  orderNumber: string;
  sellerName?: string;
  customerName?: string;
  totalAmount: number;
  subtotal: number;
  shippingCost?: number;
  discountAmount?: number;
  orderDate: string;
  paymentMethod: string;
  paymentStatus: string;
  items?: Array<{
    productName: string;
    quantity: number;
    price: number;
  }>;
  customerNotes?: string;
  orderUrl?: string;
}

function buildItemsTableHtml(items: SellerNewSaleEmailData['items']): string {
  if (!items?.length) return '';
  const displayItems = items.slice(0, 5);
  const rows = displayItems
    .map((item) => {
      const itemPrice = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(item.price);
      const itemTotal = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(
        item.price * item.quantity
      );
      return `<tr>
        <td style="padding:8px 6px;border-bottom:1px solid #f0f0f0;font-size:12px;color:#1a1a1a;">${escapeHtml(item.productName)}</td>
        <td style="padding:8px 6px;border-bottom:1px solid #f0f0f0;font-size:12px;color:#1a1a1a;text-align:center;">${item.quantity}</td>
        <td style="padding:8px 6px;border-bottom:1px solid #f0f0f0;font-size:12px;color:#1a1a1a;text-align:right;">${escapeHtml(itemPrice)}</td>
        <td style="padding:8px 6px;border-bottom:1px solid #f0f0f0;font-size:12px;color:#1a1a1a;text-align:right;">${escapeHtml(itemTotal)}</td>
      </tr>`;
    })
    .join('');

  const truncatedNote = items.length > 5
    ? `\n<p style="font-size:11px;color:#737373;margin:8px 0 0 0;">e mais ${items.length - 5} ${items.length - 5 === 1 ? 'item' : 'itens'}</p>`
    : '';

  return `
<p style="font-size:12px;font-weight:600;color:#1a1a1a;margin:20px 0 8px 0;">Itens do pedido:</p>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="border-collapse:collapse;border:1px solid #f0f0f0;border-radius:8px;overflow:hidden;">
  <thead>
    <tr style="background:#f9f9f9;">
      <th style="padding:8px 6px;text-align:left;font-size:10px;color:#737373;text-transform:uppercase;letter-spacing:1px;font-weight:600;">Produto</th>
      <th style="padding:8px 6px;text-align:center;font-size:10px;color:#737373;text-transform:uppercase;letter-spacing:1px;font-weight:600;">Qtd</th>
      <th style="padding:8px 6px;text-align:right;font-size:10px;color:#737373;text-transform:uppercase;letter-spacing:1px;font-weight:600;">Preço unit.</th>
      <th style="padding:8px 6px;text-align:right;font-size:10px;color:#737373;text-transform:uppercase;letter-spacing:1px;font-weight:600;">Total</th>
    </tr>
  </thead>
  <tbody>${rows}</tbody>
</table>${truncatedNote}`;
}

function buildItemsText(items: SellerNewSaleEmailData['items']): string {
  if (!items?.length) return '';
  const truncatedNote = items.length > 5
    ? `\ne mais ${items.length - 5} ${items.length - 5 === 1 ? 'item' : 'itens'}`
    : '';
  return (
    'Itens do pedido:\n' +
    items
      .slice(0, 5)
      .map((item) => {
        const itemPrice = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(item.price);
        const itemTotal = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(
          item.price * item.quantity
        );
        return `- ${item.productName} | Qtd: ${item.quantity} x ${itemPrice} = ${itemTotal}`;
      })
      .join('\n') +
    truncatedNote +
    '\n\n'
  );
}

export function sellerNewSaleTemplate(data: SellerNewSaleEmailData): EmailTemplate {
  const {
    orderNumber,
    sellerName,
    customerName,
    totalAmount,
    subtotal,
    shippingCost,
    discountAmount,
    orderDate,
    paymentMethod,
    paymentStatus,
    items,
    customerNotes,
    orderUrl,
  } = data;

  const displaySellerName = sellerName || 'Vendedor';
  const displayCustomerName = customerName || 'Cliente';

  const formattedTotal = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(totalAmount);
  const formattedSubtotal = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(subtotal);
  const formattedShipping = shippingCost != null
    ? new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(shippingCost)
    : null;
  const formattedDiscount = discountAmount != null && discountAmount > 0
    ? new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(discountAmount)
    : null;

  const formattedDate = new Date(orderDate).toLocaleString('pt-BR', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });

  const rawUrl = orderUrl || `${APP_URL}/vendedor/pedidos`;
  const url = sanitizeUrl(rawUrl);

  // Value highlight using buildInfoGrid (single item = 100% width)
  const valueHighlight = buildInfoGrid([
    { label: 'Valor Total', value: formattedTotal },
  ]);

  // Order info grid
  const orderInfoGrid = buildInfoGrid([
    { label: 'Pedido', value: `#${orderNumber}` },
    { label: 'Data', value: formattedDate },
    { label: 'Cliente', value: displayCustomerName },
  ]);

  const paymentGrid = buildInfoGrid([
    { label: 'Forma de pagamento', value: paymentMethod },
    { label: 'Status do pagamento', value: paymentStatus },
  ]);

  const itemsTableBlock = buildItemsTableHtml(items);

  // Financial summary block
  const summaryRows = [
    `<tr>
      <td style="padding:6px 0;font-size:12px;color:#404040;">Subtotal</td>
      <td style="padding:6px 0;font-size:12px;color:#404040;text-align:right;">${escapeHtml(formattedSubtotal)}</td>
    </tr>`,
    formattedShipping
      ? `<tr>
          <td style="padding:6px 0;font-size:12px;color:#404040;">Frete</td>
          <td style="padding:6px 0;font-size:12px;color:#404040;text-align:right;">${escapeHtml(formattedShipping)}</td>
        </tr>`
      : '',
    formattedDiscount
      ? `<tr>
          <td style="padding:6px 0;font-size:12px;color:#404040;">Desconto</td>
          <td style="padding:6px 0;font-size:12px;color:#404040;text-align:right;">-${escapeHtml(formattedDiscount)}</td>
        </tr>`
      : '',
    `<tr style="border-top:1px solid #e5e7eb;">
      <td style="padding:8px 0 4px 0;font-size:13px;font-weight:700;color:#1a1a1a;">Total</td>
      <td style="padding:8px 0 4px 0;font-size:13px;font-weight:700;color:#059669;text-align:right;">${escapeHtml(formattedTotal)}</td>
    </tr>`,
  ]
    .filter(Boolean)
    .join('');

  const financialSummary = `
<p style="font-size:12px;font-weight:600;color:#1a1a1a;margin:20px 0 8px 0;">Resumo financeiro:</p>
<div style="background:#f9f9f9;border-radius:8px;padding:12px 16px;">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">
    ${summaryRows}
  </table>
</div>`;

  const notesBlock = customerNotes
    ? `<div style="background:#FDF5F0;border-left:3px solid #e6a57e;border-radius:0 8px 8px 0;padding:12px 16px;margin:20px 0;">
        <p style="font-size:12px;font-weight:600;color:#B8885E;margin:0 0 6px 0;text-transform:uppercase;letter-spacing:1px;">Observações do cliente</p>
        <p style="font-size:13px;color:#1a1a1a;margin:0;">${escapeHtml(customerNotes)}</p>
      </div>`
    : '';

  const nextSteps = `<p style="font-size:12px;font-weight:600;color:#1a1a1a;margin:20px 0 8px 0;text-transform:uppercase;letter-spacing:1px;">Próximos passos:</p>
<ol style="font-size:13px;color:#404040;margin:0 0 20px 0;padding-left:20px;line-height:1.6;">
  <li>Confirme o pedido no painel do vendedor.</li>
  <li>Prepare os itens para envio.</li>
  <li>Gere a etiqueta e poste em até 48 horas.</li>
  <li>Mantenha o cliente informado sobre o andamento.</li>
</ol>`;

  const contentHtml = `
<p style="font-size:20px;font-weight:700;color:#1a1a1a;margin:0 0 6px;">Nova venda recebida!</p>
<p style="font-size:13px;color:#666;margin:0 0 20px;">Olá ${escapeHtml(displaySellerName)}, você acabou de receber um novo pedido na Modify.</p>
${valueHighlight}
${orderInfoGrid}
<div style="margin-top:4px;">
${paymentGrid}
</div>
${itemsTableBlock}
${financialSummary}
${notesBlock}
${nextSteps}
<div style="text-align:center;margin:24px 0 8px 0;">
${buildCtaButton('Ver pedido', url)}
</div>`;

  const html = wrapEmailLayout({
    title: `Nova venda — pedido #${orderNumber}`,
    preheader: `Pedido #${orderNumber} — ${formattedTotal}. Prepare o envio.`,
    categoryTag: 'Vendas',
    badge: { text: 'NOVA VENDA', bgColor: '#E8F5E9', textColor: '#2E7D32' },
    contentHtml,
    footerContext: 'seller',
    isMarketing: false,
  });

  const itemsText = buildItemsText(items);
  const notesText = customerNotes ? `Observações do cliente:\n${customerNotes}\n\n` : '';

  const text = `Olá, ${displaySellerName}!

Você acaba de receber um novo pedido na Modify.

Valor Total: ${formattedTotal}

Pedido: #${orderNumber}
Data: ${formattedDate}
Cliente: ${displayCustomerName}
Forma de pagamento: ${paymentMethod}
Status do pagamento: ${paymentStatus}

${itemsText}Resumo financeiro:
Subtotal: ${formattedSubtotal}
${formattedShipping ? `Frete: ${formattedShipping}\n` : ''}${formattedDiscount ? `Desconto: -${formattedDiscount}\n` : ''}Total: ${formattedTotal}

${notesText}Próximos passos:
1. Confirme o pedido no painel do vendedor.
2. Prepare os itens para envio.
3. Gere a etiqueta e poste em até 48 horas.
4. Mantenha o cliente informado sobre o andamento.

Ver pedido: ${rawUrl}`;

  return {
    subject: `Nova venda! Pedido #${orderNumber}`,
    html,
    text,
  };
}
