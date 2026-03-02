/**
 * Template de email para envio da NF-e ao comprador (usa layout base).
 * NF-e é opcional: este template é usado quando o vendedor opta por anexar e enviar a NF-e ao comprador.
 */

import { wrapEmailLayout } from '../layout';

export interface OrderInvoiceEmailData {
  orderNumber: string;
  customerName?: string;
  invoiceUrl: string;
  invoiceFileName?: string;
}

export interface OrderInvoiceEmailTemplate {
  subject: string;
  html: string;
  text: string;
}

const CUSTOM_STYLES = `
  .order-info { background: #e5e7eb; padding: 15px; border-radius: 6px; margin: 20px 0; }
`;

export function orderInvoiceTemplate(data: OrderInvoiceEmailData): OrderInvoiceEmailTemplate {
  const { orderNumber, customerName, invoiceUrl, invoiceFileName } = data;
  const displayName = customerName || 'Cliente';

  const contentHtml = `
    <h2>Olá, ${displayName}!</h2>
    <p>O vendedor anexou a Nota Fiscal Eletrônica (NF-e) referente ao seu pedido.</p>
    <div class="order-info">
      <p><strong>Pedido:</strong> #${orderNumber}</p>
      ${invoiceFileName ? `<p><strong>Arquivo:</strong> ${invoiceFileName}</p>` : ''}
    </div>
    <p>Clique no botão abaixo para visualizar ou baixar a NF-e:</p>
    <div style="text-align: center;">
      <a href="${invoiceUrl}" class="button" target="_blank" rel="noopener noreferrer">Ver / Baixar NF-e</a>
    </div>
    <p>Se o botão não funcionar, copie e cole este link no seu navegador:</p>
    <p style="word-break: break-all; font-size: 12px; color: #666;">${invoiceUrl}</p>
    <p>Em caso de dúvidas, entre em contato com o vendedor ou com nosso suporte.</p>
  `;

  const html = wrapEmailLayout({
    title: 'NF-e do Pedido - Modify',
    headerTitle: 'Nota Fiscal do seu pedido',
    headerSubtitle: 'Nota Fiscal do seu pedido',
    contentHtml,
    accentColor: '#059669',
    customStyles: CUSTOM_STYLES,
  });

  return {
    subject: `Sua NF-e do Pedido #${orderNumber} - Modify`,
    html,
    text: `
      NF-e do Pedido #${orderNumber} - Modify
      
      Olá, ${displayName}!
      
      O vendedor anexou a Nota Fiscal Eletrônica (NF-e) referente ao seu pedido.
      
      Pedido: #${orderNumber}
      ${invoiceFileName ? `Arquivo: ${invoiceFileName}` : ''}
      
      Para visualizar ou baixar a NF-e, acesse:
      ${invoiceUrl}
      
      Em caso de dúvidas, entre em contato com o vendedor ou com nosso suporte.
      
      © 2024 Modify. Todos os direitos reservados.
    `,
  };
}
