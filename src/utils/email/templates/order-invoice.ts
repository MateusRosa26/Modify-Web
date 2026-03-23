/**
 * Template de email para envio da NF-e ao comprador (usa layout base).
 * NF-e é opcional: este template é usado quando o vendedor opta por anexar e enviar a NF-e ao comprador.
 */

import { escapeHtml, sanitizeUrl } from '@utils/email/escape-html';
import { wrapEmailLayout, buildCtaButton, buildInfoGrid } from '@utils/email/layout';
import type { EmailTemplate } from '@utils/email/layout';

export interface OrderInvoiceEmailData {
  orderNumber: string;
  customerName?: string;
  invoiceUrl: string;
  invoiceFileName?: string;
}

export function orderInvoiceTemplate(data: OrderInvoiceEmailData): EmailTemplate {
  const { orderNumber, customerName, invoiceUrl, invoiceFileName } = data;

  const displayName = customerName || 'Cliente';
  // SECURITY: sanitize external URL before using in href
  const safeInvoiceUrl = sanitizeUrl(invoiceUrl);

  const infoGrid = buildInfoGrid([
    { label: 'Pedido', value: `#${orderNumber}` },
  ]);

  const fileNameBlock = invoiceFileName
    ? `<p style="font-size:13px;color:#404040;margin:12px 0 0 0;"><strong>Arquivo:</strong> ${escapeHtml(invoiceFileName)}</p>`
    : '';

  const contentHtml = `
<p style="font-size:18px;font-weight:700;color:#1a1a1a;margin:0 0 4px 0;">Ol&aacute;, ${escapeHtml(displayName)}!</p>
<p style="font-size:13px;color:#404040;margin:0 0 20px 0;">O vendedor disponibilizou a Nota Fiscal Eletr&ocirc;nica (NF-e) referente ao seu pedido.</p>
${infoGrid}
${fileNameBlock}
<p style="font-size:13px;color:#404040;margin:20px 0;">Sua NF-e est&aacute; dispon&iacute;vel para visualiza&ccedil;&atilde;o ou download:</p>
<div style="text-align:center;margin:24px 0 8px 0;">
${buildCtaButton('Ver NF-e', safeInvoiceUrl, '#059669')}
</div>
<p style="font-size:12px;color:#737373;text-align:center;margin:16px 0 0 0;">Em caso de d&uacute;vidas, entre em contato com o vendedor ou com nosso suporte.</p>`;

  const html = wrapEmailLayout({
    title: `NF-e do pedido #${orderNumber}`,
    preheader: `NF-e do pedido #${orderNumber} disponível.`,
    categoryTag: 'Pedido',
    contentHtml,
    ctaColor: '#059669',
    footerContext: 'buyer',
    isMarketing: false,
  });

  const text = `Olá, ${displayName}!

O vendedor disponibilizou a Nota Fiscal Eletrônica (NF-e) referente ao seu pedido.

Pedido: #${orderNumber}
${invoiceFileName ? `Arquivo: ${invoiceFileName}\n` : ''}
Para visualizar ou baixar a NF-e, acesse:
${invoiceUrl}

Em caso de dúvidas, entre em contato com o vendedor ou com nosso suporte.

Equipe Modify`;

  return {
    subject: `NF-e do pedido #${orderNumber}`,
    html,
    text,
  };
}
