/**
 * Template de email para envio da NF-e ao comprador
 */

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

export function orderInvoiceTemplate(data: OrderInvoiceEmailData): OrderInvoiceEmailTemplate {
  const { orderNumber, customerName, invoiceUrl, invoiceFileName } = data;
  const displayName = customerName || 'Cliente';

  return {
    subject: `Sua NF-e do Pedido #${orderNumber} - Modify`,
    html: `
      <!DOCTYPE html>
      <html>
      <head>
        <meta charset="utf-8">
        <meta name="viewport" content="width=device-width, initial-scale=1.0">
        <title>NF-e do Pedido - Modify</title>
        <style>
          body { font-family: Arial, sans-serif; line-height: 1.6; color: #333; }
          .container { max-width: 600px; margin: 0 auto; padding: 20px; }
          .header { background: #059669; color: white; padding: 20px; text-align: center; }
          .content { padding: 30px; background: #f9f9f9; }
          .button { 
            display: inline-block; 
            background: #059669; 
            color: white; 
            padding: 12px 24px; 
            text-decoration: none; 
            border-radius: 6px; 
            margin: 20px 0;
          }
          .order-info { 
            background: #e5e7eb; 
            padding: 15px; 
            border-radius: 6px; 
            margin: 20px 0;
          }
          .footer { text-align: center; padding: 20px; color: #666; font-size: 14px; }
        </style>
      </head>
      <body>
        <div class="container">
          <div class="header">
            <h1>Modify</h1>
            <p>Nota Fiscal do seu pedido</p>
          </div>
          
          <div class="content">
            <h2>Olá, ${displayName}!</h2>
            <p>O vendedor anexou a Nota Fiscal Eletrônica (NF-e) referente ao seu pedido.</p>
            
            <div class="order-info">
              <p><strong>Pedido:</strong> #${orderNumber}</p>
              ${invoiceFileName ? `<p><strong>Arquivo:</strong> ${invoiceFileName}</p>` : ''}
            </div>
            
            <p>Clique no botão abaixo para visualizar ou baixar a NF-e:</p>
            <div style="text-align: center;">
              <a href="${invoiceUrl}" class="button" target="_blank" rel="noopener noreferrer">
                Ver / Baixar NF-e
              </a>
            </div>
            
            <p>Se o botão não funcionar, copie e cole este link no seu navegador:</p>
            <p style="word-break: break-all; font-size: 12px; color: #666;">${invoiceUrl}</p>
            
            <p>Em caso de dúvidas, entre em contato com o vendedor ou com nosso suporte.</p>
          </div>
          
          <div class="footer">
            <p>© 2024 Modify. Todos os direitos reservados.</p>
            <p>Este é um email automático, não responda.</p>
          </div>
        </div>
      </body>
      </html>
    `,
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
    `
  };
}
