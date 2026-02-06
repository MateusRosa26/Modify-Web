/**
 * Template de email para notificação de nova venda ao vendedor
 */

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

export interface SellerNewSaleEmailTemplate {
  subject: string;
  html: string;
  text: string;
}

export function sellerNewSaleTemplate(data: SellerNewSaleEmailData): SellerNewSaleEmailTemplate {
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
    orderUrl
  } = data;

  const displaySellerName = sellerName || 'Vendedor';
  const displayCustomerName = customerName || 'Cliente';
  const formattedTotal = new Intl.NumberFormat('pt-BR', { 
    style: 'currency', 
    currency: 'BRL' 
  }).format(totalAmount);
  const formattedSubtotal = new Intl.NumberFormat('pt-BR', { 
    style: 'currency', 
    currency: 'BRL' 
  }).format(subtotal);
  const formattedShipping = shippingCost ? new Intl.NumberFormat('pt-BR', { 
    style: 'currency', 
    currency: 'BRL' 
  }).format(shippingCost) : null;
  const formattedDiscount = discountAmount ? new Intl.NumberFormat('pt-BR', { 
    style: 'currency', 
    currency: 'BRL' 
  }).format(discountAmount) : null;

  // Gerar lista de itens
  const itemsHtml = items && items.length > 0 ? `
    <div class="items-list">
      <h3>Itens do Pedido:</h3>
      ${items.map(item => {
        const itemTotal = new Intl.NumberFormat('pt-BR', { 
          style: 'currency', 
          currency: 'BRL' 
        }).format(item.price * item.quantity);
        const itemPrice = new Intl.NumberFormat('pt-BR', { 
          style: 'currency', 
          currency: 'BRL' 
        }).format(item.price);
        return `
          <div class="item">
            <p><strong>${item.productName}</strong></p>
            <p>Quantidade: ${item.quantity} x ${itemPrice} = ${itemTotal}</p>
          </div>
        `;
      }).join('')}
    </div>
  ` : '';

  const itemsText = items && items.length > 0 ? `
Itens do Pedido:
${items.map(item => {
  const itemTotal = new Intl.NumberFormat('pt-BR', { 
    style: 'currency', 
    currency: 'BRL' 
  }).format(item.price * item.quantity);
  const itemPrice = new Intl.NumberFormat('pt-BR', { 
    style: 'currency', 
    currency: 'BRL' 
  }).format(item.price);
  return `- ${item.productName}\n  Quantidade: ${item.quantity} x ${itemPrice} = ${itemTotal}`;
}).join('\n')}
  ` : '';

  return {
    subject: `🎉 Nova Venda! Pedido #${orderNumber} - ${formattedTotal}`,
    html: `
      <!DOCTYPE html>
      <html>
      <head>
        <meta charset="utf-8">
        <meta name="viewport" content="width=device-width, initial-scale=1.0">
        <title>Nova Venda - Modify</title>
        <style>
          body { font-family: Arial, sans-serif; line-height: 1.6; color: #333; }
          .container { max-width: 600px; margin: 0 auto; padding: 20px; }
          .header { background: linear-gradient(135deg, #059669 0%, #047857 100%); color: white; padding: 30px 20px; text-align: center; border-radius: 8px 8px 0 0; }
          .header h1 { margin: 0; font-size: 28px; }
          .header p { margin: 10px 0 0 0; font-size: 18px; }
          .celebration { font-size: 48px; margin: 0; }
          .content { padding: 30px; background: #f9f9f9; border-radius: 0 0 8px 8px; }
          .highlight-box { 
            background: linear-gradient(135deg, #10b981 0%, #059669 100%); 
            color: white; 
            padding: 20px; 
            border-radius: 8px; 
            text-align: center;
            margin: 20px 0;
            box-shadow: 0 4px 6px rgba(0, 0, 0, 0.1);
          }
          .highlight-box .amount { 
            font-size: 36px; 
            font-weight: bold; 
            margin: 10px 0;
          }
          .order-info { 
            background: white; 
            padding: 20px; 
            border-radius: 8px; 
            margin: 20px 0;
            border-left: 4px solid #059669;
            box-shadow: 0 2px 4px rgba(0, 0, 0, 0.05);
          }
          .order-info p { margin: 8px 0; }
          .order-info strong { color: #059669; }
          .items-list { 
            background: white; 
            padding: 20px; 
            border-radius: 8px; 
            margin: 20px 0;
            box-shadow: 0 2px 4px rgba(0, 0, 0, 0.05);
          }
          .items-list h3 { 
            margin-top: 0; 
            color: #059669;
            border-bottom: 2px solid #e5e7eb;
            padding-bottom: 10px;
          }
          .item { 
            padding: 12px; 
            border-bottom: 1px solid #e5e7eb;
            margin: 0;
          }
          .item:last-child { border-bottom: none; }
          .item p { margin: 4px 0; }
          .summary { 
            background: #f3f4f6; 
            padding: 15px; 
            border-radius: 6px; 
            margin: 20px 0;
          }
          .summary p { 
            margin: 8px 0; 
            display: flex;
            justify-content: space-between;
          }
          .summary .total { 
            font-size: 20px; 
            font-weight: bold; 
            color: #059669;
            border-top: 2px solid #059669;
            padding-top: 10px;
            margin-top: 10px;
          }
          .button { 
            display: inline-block; 
            background: linear-gradient(135deg, #059669 0%, #047857 100%); 
            color: white; 
            padding: 14px 32px; 
            text-decoration: none; 
            border-radius: 8px; 
            margin: 20px 0;
            font-weight: bold;
            box-shadow: 0 4px 6px rgba(0, 0, 0, 0.1);
            transition: transform 0.2s;
          }
          .button:hover {
            transform: translateY(-2px);
            box-shadow: 0 6px 8px rgba(0, 0, 0, 0.15);
          }
          .alert { 
            background: #fef3c7; 
            border-left: 4px solid #f59e0b; 
            padding: 15px; 
            border-radius: 6px; 
            margin: 20px 0;
          }
          .footer { 
            text-align: center; 
            padding: 20px; 
            color: #666; 
            font-size: 14px;
            border-top: 1px solid #e5e7eb;
            margin-top: 20px;
          }
          .badge {
            display: inline-block;
            padding: 4px 12px;
            border-radius: 12px;
            font-size: 12px;
            font-weight: bold;
            text-transform: uppercase;
          }
          .badge-success { background: #d1fae5; color: #065f46; }
          .badge-warning { background: #fef3c7; color: #92400e; }
          .badge-info { background: #dbeafe; color: #1e40af; }
        </style>
      </head>
      <body>
        <div class="container">
          <div class="header">
            <div class="celebration">🎉</div>
            <h1>Parabéns!</h1>
            <p>Você realizou uma nova venda!</p>
          </div>
          
          <div class="content">
            <h2>Olá, ${displaySellerName}!</h2>
            <p>Temos ótimas notícias! Você acabou de receber um novo pedido na Modify.</p>
            
            <div class="highlight-box">
              <p style="margin: 0; font-size: 16px;">Valor Total</p>
              <div class="amount">${formattedTotal}</div>
              <p style="margin: 0; opacity: 0.9;">Pedido #${orderNumber}</p>
            </div>
            
            <div class="order-info">
              <h3 style="margin-top: 0; color: #059669;">Detalhes do Pedido</h3>
              <p><strong>Número do Pedido:</strong> #${orderNumber}</p>
              <p><strong>Data:</strong> ${new Date(orderDate).toLocaleString('pt-BR', {
                day: '2-digit',
                month: '2-digit', 
                year: 'numeric',
                hour: '2-digit',
                minute: '2-digit'
              })}</p>
              <p><strong>Cliente:</strong> ${displayCustomerName}</p>
              <p><strong>Forma de Pagamento:</strong> 
                <span class="badge badge-info">${paymentMethod}</span>
              </p>
              <p><strong>Status do Pagamento:</strong> 
                <span class="badge ${paymentStatus === 'paid' ? 'badge-success' : 'badge-warning'}">${paymentStatus}</span>
              </p>
            </div>
            
            ${itemsHtml}
            
            <div class="summary">
              <h3 style="margin-top: 0; color: #059669;">Resumo Financeiro</h3>
              <p>
                <span>Subtotal:</span>
                <span>${formattedSubtotal}</span>
              </p>
              ${formattedShipping ? `
                <p>
                  <span>Frete:</span>
                  <span>${formattedShipping}</span>
                </p>
              ` : ''}
              ${formattedDiscount ? `
                <p>
                  <span>Desconto:</span>
                  <span>-${formattedDiscount}</span>
                </p>
              ` : ''}
              <p class="total">
                <span>Total:</span>
                <span>${formattedTotal}</span>
              </p>
            </div>
            
            ${customerNotes ? `
              <div class="alert">
                <h4 style="margin-top: 0; color: #92400e;">📝 Observações do Cliente:</h4>
                <p style="margin-bottom: 0;">${customerNotes}</p>
              </div>
            ` : ''}
            
            <div style="text-align: center; margin: 30px 0;">
              ${orderUrl ? `
                <a href="${orderUrl}" class="button">
                  Ver Pedido Completo
                </a>
              ` : `
                <a href="https://app.modifybr.com/seller/orders/${orderNumber}" class="button">
                  Ver Pedido Completo
                </a>
              `}
            </div>
            
            <div class="order-info" style="border-left-color: #3b82f6;">
              <h4 style="margin-top: 0; color: #3b82f6;">📦 Próximos Passos:</h4>
              <ol style="margin: 10px 0; padding-left: 20px;">
                <li>Confirme o pedido no painel do vendedor</li>
                <li>Prepare os itens para envio</li>
                <li>Atualize o status do pedido conforme o progresso</li>
                <li>Mantenha o cliente informado sobre o andamento</li>
              </ol>
            </div>
            
            <p style="text-align: center; color: #666; margin-top: 30px;">
              💚 Obrigado por vender na Modify!
            </p>
          </div>
          
          <div class="footer">
            <p><strong>Modify</strong> - Sua plataforma de vendas</p>
            <p>© 2024 Modify. Todos os direitos reservados.</p>
            <p style="font-size: 12px; color: #999;">Este é um email automático, não responda.</p>
          </div>
        </div>
      </body>
      </html>
    `,
    text: `
🎉 NOVA VENDA! - Modify

Olá, ${displaySellerName}!

Parabéns! Você acabou de receber um novo pedido na Modify.

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

VALOR TOTAL: ${formattedTotal}
Pedido #${orderNumber}

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

DETALHES DO PEDIDO:

Número do Pedido: #${orderNumber}
Data: ${new Date(orderDate).toLocaleString('pt-BR')}
Cliente: ${displayCustomerName}
Forma de Pagamento: ${paymentMethod}
Status do Pagamento: ${paymentStatus}

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

${itemsText}

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

RESUMO FINANCEIRO:

Subtotal: ${formattedSubtotal}
${formattedShipping ? `Frete: ${formattedShipping}` : ''}
${formattedDiscount ? `Desconto: -${formattedDiscount}` : ''}
─────────────────────────────────────────
Total: ${formattedTotal}

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

${customerNotes ? `
📝 OBSERVAÇÕES DO CLIENTE:
${customerNotes}

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
` : ''}

📦 PRÓXIMOS PASSOS:

1. Confirme o pedido no painel do vendedor
2. Prepare os itens para envio
3. Atualize o status do pedido conforme o progresso
4. Mantenha o cliente informado sobre o andamento

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

Acesse o pedido completo em:
${orderUrl || `https://app.modifybr.com/seller/orders/${orderNumber}`}

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

💚 Obrigado por vender na Modify!

© 2024 Modify. Todos os direitos reservados.
Este é um email automático, não responda.
    `
  };
}
