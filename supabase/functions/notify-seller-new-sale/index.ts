/**
 * Edge Function: notify-seller-new-sale
 * Envia email automático para o vendedor quando uma nova venda é criada
 * Disparada por Database Trigger/Webhook
 */

import { serve } from 'https://deno.land/std@0.168.0/http/server.ts'
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'

const SUPABASE_URL = Deno.env.get('SUPABASE_URL')!
const SUPABASE_SERVICE_ROLE_KEY = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!

interface OrderRecord {
  id: string;
  order_number: string;
  seller_id: string;
  user_id: string;
  total_amount: number;
  subtotal: number;
  shipping_cost?: number;
  discount_amount?: number;
  order_date: string;
  payment_method: string;
  payment_status: string;
  customer_notes?: string;
  status: string;
  billing_address_id?: string;
}

interface OrderItem {
  product_name: string;
  quantity: number;
  price: number;
  size?: string;
  color?: string;
}

serve(async (req) => {
  const corsHeaders = {
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
    'Content-Type': 'application/json',
  }

  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders })
  }

  try {
    console.log('🔔 [notify-seller-new-sale] Iniciando notificação...')

    // Parse webhook payload
    const payload = await req.json()
    console.log('📦 [notify-seller-new-sale] Payload recebido:', payload.type)

    // Extrair dados do pedido
    const order: OrderRecord = payload.record || payload.new_record || payload

    if (!order || !order.id) {
      console.error('❌ [notify-seller-new-sale] Dados de pedido inválidos')
      return new Response(
        JSON.stringify({ success: false, error: 'Dados de pedido inválidos' }),
        { status: 400, headers: corsHeaders }
      )
    }

    console.log('📋 [notify-seller-new-sale] Pedido:', {
      id: order.id,
      order_number: order.order_number,
      seller_id: order.seller_id,
      total_amount: order.total_amount,
      status: order.status,
      payment_status: order.payment_status
    })

    // Verificar se é uma nova venda confirmada ou pagamento aprovado
    const validStatuses = ['PAYMENT_CONFIRMED', 'IN_PRODUCTION', 'READY_TO_SHIP', 'SHIPPED', 'DELIVERED', 'COMPLETED']
    
    const shouldNotify = 
      (payload.type === 'INSERT' && validStatuses.includes(order.status)) || 
      (payload.type === 'UPDATE' && 
       payload.old_record?.payment_status !== 'PAID' && 
       order.payment_status === 'PAID')

    if (!shouldNotify) {
      console.log('ℹ️ [notify-seller-new-sale] Notificação não necessária para este evento. Status:', order.status)
      return new Response(
        JSON.stringify({ success: true, message: 'Notificação não necessária', status: order.status }),
        { status: 200, headers: corsHeaders }
      )
    }

    // Criar cliente Supabase
    const supabase = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY)

    // Garantir que temos billing_address_id (pode não vir no payload do trigger)
    if (!(order as any).billing_address_id) {
      const { data: orderRow } = await supabase.from('orders').select('billing_address_id').eq('id', order.id).maybeSingle()
      if (orderRow) (order as any).billing_address_id = orderRow.billing_address_id
    }

    // Buscar informações do vendedor (incluindo dados para nota fiscal)
    console.log('👤 [notify-seller-new-sale] Buscando dados do vendedor...')
    const { data: seller, error: sellerError } = await supabase
      .from('seller_profiles')
      .select('brand_name, user_id, cnpj, razao_social, inscricao_estadual_municipal, endereco_completo')
      .eq('id', order.seller_id)
      .single()

    if (sellerError || !seller) {
      console.error('❌ [notify-seller-new-sale] Erro ao buscar vendedor:', sellerError)
      return new Response(
        JSON.stringify({ success: false, error: 'Vendedor não encontrado' }),
        { status: 404, headers: corsHeaders }
      )
    }

    // Buscar email do vendedor
    console.log('📧 [notify-seller-new-sale] Buscando email do vendedor...')
    const { data: { user: sellerUser }, error: userError } = await supabase.auth.admin.getUserById(seller.user_id)

    if (userError || !sellerUser?.email) {
      console.error('❌ [notify-seller-new-sale] Erro ao buscar email do vendedor:', userError)
      return new Response(
        JSON.stringify({ success: false, error: 'Email do vendedor não encontrado' }),
        { status: 404, headers: corsHeaders }
      )
    }

    // Buscar informações do cliente
    console.log('👥 [notify-seller-new-sale] Buscando dados do cliente...')
    const { data: { user: customerUser }, error: customerError } = await supabase.auth.admin.getUserById(order.user_id)

    // Buscar itens do pedido
    console.log('📦 [notify-seller-new-sale] Buscando itens do pedido...')
    const { data: orderItems, error: itemsError } = await supabase
      .from('order_items')
      .select(`
        quantity,
        unit_price,
        product_id,
        selected_size,
        selected_color,
        products (
          name
        )
      `)
      .eq('order_id', order.id)

    const items: OrderItem[] = orderItems?.map((item: any) => ({
      product_name: item.products?.name || 'Produto',
      quantity: item.quantity,
      price: item.unit_price,
      size: item.selected_size ?? undefined,
      color: item.selected_color ?? undefined,
    })) || []

    console.log('📦 [notify-seller-new-sale] Itens encontrados:', items.length)

    const appUrlForEmails = Deno.env.get('VITE_APP_URL') || Deno.env.get('APP_URL') || 'https://www.modifybr.com.br'
    // Preparar dados do email (incluindo dados para nota fiscal)
    const emailData = {
      orderId: order.id,
      orderNumber: order.order_number,
      appUrl: appUrlForEmails,
      sellerName: seller.brand_name,
      customerName: customerUser?.user_metadata?.name || customerUser?.email?.split('@')[0],
      totalAmount: order.total_amount,
      subtotal: order.subtotal,
      shippingCost: order.shipping_cost,
      discountAmount: order.discount_amount,
      orderDate: order.order_date || order.created_at,
      paymentMethod: order.payment_method,
      paymentStatus: order.payment_status,
      items,
      customerNotes: order.customer_notes,
      // Dados para emissão de nota fiscal
      sellerCNPJ: seller.cnpj,
      sellerRazaoSocial: seller.razao_social,
      sellerInscricaoEstadual: seller.inscricao_estadual_municipal,
      sellerEndereco: seller.endereco_completo
    }

    // Gerar HTML do email usando o template
    const emailTemplate = generateEmailTemplate(emailData)

    console.log('📧 [notify-seller-new-sale] Enviando email para:', sellerUser.email)

    // Enviar email via função send-email
    // Nota: O SDK do Supabase já passa automaticamente a autenticação via Service Role Key
    const { data: emailResult, error: emailError } = await supabase.functions.invoke('send-email', {
      body: {
        to: sellerUser.email,
        subject: emailTemplate.subject,
        html: emailTemplate.html,
        text: emailTemplate.text
      }
    })

    if (emailError) {
      console.error('❌ [notify-seller-new-sale] Erro ao enviar email:', emailError)
      return new Response(
        JSON.stringify({ success: false, error: 'Erro ao enviar email', details: emailError }),
        { status: 500, headers: corsHeaders }
      )
    }

    console.log('✅ [notify-seller-new-sale] Email enviado ao vendedor.')

    // B4: Enviar confirmação de pedido ao comprador (mesmo gatilho)
    const buyerEmail = customerUser?.email
    if (buyerEmail) {
      const nomeCliente = customerUser?.user_metadata?.name || buyerEmail.split('@')[0] || 'Cliente'
      const valorTotal = new Intl.NumberFormat('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(order.total_amount)
      let enderecoEntrega = 'Endereço não informado'
      const orderWithAddress = order as OrderRecord & { billing_address_id?: string }
      if (orderWithAddress.billing_address_id) {
        const { data: addr } = await supabase
          .from('addresses')
          .select('street_address, address_line_2, city, state, postal_code, country, recipient_name')
          .eq('id', orderWithAddress.billing_address_id)
          .maybeSingle()
        if (addr) {
          const parts = [addr.street_address, addr.address_line_2, addr.city, addr.state, addr.postal_code, addr.country].filter(Boolean)
          enderecoEntrega = (addr.recipient_name ? `${addr.recipient_name}, ` : '') + parts.join(', ')
        }
      }
      const appUrl = Deno.env.get('VITE_APP_URL') || Deno.env.get('APP_URL') || 'https://www.modifybr.com.br'
      const trackUrl = `${appUrl}/user/orders/${order.id}`
      const b4Items = items.map((i: OrderItem) => ({
        productName: i.product_name,
        quantity: i.quantity,
        size: i.size,
        color: i.color,
      }))
      const b4 = buildBuyerConfirmationEmail({
        nome_cliente: nomeCliente,
        numero_pedido: order.order_number,
        nome_marca: seller.brand_name || 'Loja',
        valor_total: valorTotal,
        endereco_entrega: enderecoEntrega,
        trackOrderUrl: trackUrl,
        items: b4Items,
      })
      const { error: b4Error } = await supabase.functions.invoke('send-email', {
        body: { to: buyerEmail, subject: b4.subject, html: b4.html, text: b4.text }
      })
      if (b4Error) console.error('❌ [notify-seller-new-sale] Erro ao enviar B4 ao comprador:', b4Error)
      else console.log('✅ [notify-seller-new-sale] B4 enviado ao comprador.')
    }

    return new Response(
      JSON.stringify({ 
        success: true, 
        message: 'Notificação enviada com sucesso',
        email_sent_to: sellerUser.email,
        order_number: order.order_number
      }),
      { status: 200, headers: corsHeaders }
    )

  } catch (error) {
    console.error('❌ [notify-seller-new-sale] Erro inesperado:', error)
    return new Response(
      JSON.stringify({ 
        success: false, 
        error: error instanceof Error ? error.message : 'Erro desconhecido',
        stack: error instanceof Error ? error.stack : undefined
      }),
      { status: 500, headers: corsHeaders }
    )
  }
})

// Funções auxiliares para formatação
function formatPaymentMethod(method: string): string {
  const methods: Record<string, string> = {
    'PIX': 'PIX',
    'CREDIT_CARD': 'Cartão de Crédito',
    'DEBIT_CARD': 'Cartão de Débito',
    'BOLETO': 'Boleto Bancário'
  }
  return methods[method] || method
}

function formatPaymentStatus(status: string): string {
  const statuses: Record<string, string> = {
    'PAID': 'Pago',
    'PENDING': 'Pendente',
    'FAILED': 'Falhou',
    'REFUNDED': 'Reembolsado'
  }
  return statuses[status] || status
}

function formatCNPJ(cnpj: string): string {
  if (!cnpj) return '';
  const cleaned = cnpj.replace(/\D/g, '');
  return cleaned.replace(/^(\d{2})(\d{3})(\d{3})(\d{4})(\d{2})$/, '$1.$2.$3/$4-$5');
}

/** B4: Email de confirmação de pedido para o comprador (layout alinhado ao frontend). NF-e opcional; copy foca em preparo e envio. */
function buildBuyerConfirmationEmail(data: {
  nome_cliente: string;
  numero_pedido: string;
  nome_marca: string;
  valor_total: string;
  endereco_entrega: string;
  trackOrderUrl: string;
  items?: { productName: string; quantity: number; size?: string; color?: string }[];
}) {
  const { nome_cliente, numero_pedido, nome_marca, valor_total, endereco_entrega, trackOrderUrl, items = [] } = data
  const esc = (s: string) => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')
  const itemsRows = items.length
    ? items
        .map(
          (i) =>
            `<tr>
              <td style="padding:8px;border-bottom:1px solid #e5e7eb;">${esc(i.productName)}</td>
              <td style="padding:8px;border-bottom:1px solid #e5e7eb;">${i.quantity}</td>
              <td style="padding:8px;border-bottom:1px solid #e5e7eb;">${esc(i.size ?? '—')}</td>
              <td style="padding:8px;border-bottom:1px solid #e5e7eb;">${esc(i.color ?? '—')}</td>
            </tr>`
        )
        .join('')
    : ''
  const itemsTable =
    items.length > 0
      ? `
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
      <tbody>${itemsRows}</tbody>
    </table>`
      : ''
  const contentHtml = `
    <h2>Olá, ${esc(nome_cliente)}!</h2>
    <p>Seu pedido foi confirmado com sucesso. Aqui está o resumo:</p>
    <div style="background:#e5e7eb;padding:15px;border-radius:6px;margin:16px 0;">
      <p style="margin:8px 0;"><strong>Pedido:</strong> #${esc(numero_pedido)}</p>
      <p style="margin:8px 0;"><strong>Marca:</strong> ${esc(nome_marca)}</p>
      <p style="margin:8px 0;"><strong>Valor total:</strong> R$ ${esc(valor_total)}</p>
      <p style="margin:8px 0;"><strong>Endereço de entrega:</strong><br>${esc(endereco_entrega).replace(/\n/g, '<br>')}</p>
    </div>
    ${itemsTable}
    <p><strong>O que acontece agora?</strong></p>
    <ol>
      <li>O vendedor vai preparar e enviar seu pedido.</li>
      <li>Quando o pedido for enviado, você receberá o código de rastreio.</li>
    </ol>
    <div style="text-align: center;">
      <a href="${esc(trackOrderUrl)}" style="display:inline-block;background:#7EBFE6;color:white !important;padding:12px 24px;text-decoration:none;border-radius:6px;margin:16px 0;font-weight:600;">Acompanhar meu pedido</a>
    </div>
    <p>Obrigado por escolher a Modify e apoiar marcas independentes.</p>
  `
  const html = `<!DOCTYPE html>
<html lang="pt-BR">
<head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1.0"><title>Pedido #${esc(numero_pedido)} confirmado</title>
<style>body{font-family:Arial,sans-serif;line-height:1.6;color:#333;margin:0}.container{max-width:600px;margin:0 auto;padding:20px}.header{background:#FAFAFA;padding:24px 20px;text-align:center;border-radius:8px 8px 0 0}.content{padding:30px;background:#f9f9f9;border:1px solid #eee;border-top:4px solid #e6a57e}.footer{text-align:center;padding:20px;color:#666;font-size:14px}.button{display:inline-block;background:#7EBFE6;color:white !important;padding:12px 24px;text-decoration:none;border-radius:6px;margin:16px 0;font-weight:600}</style>
</head>
<body><div class="container"><div class="header"><p>Pedido confirmado!</p></div><div class="content">${contentHtml}</div><div class="footer"><p>© 2024 Modify. Todos os direitos reservados.</p><p>Este é um email automático, não responda.</p></div></div></body></html>`
  const itemsText =
    items.length > 0
      ? 'Itens do pedido:\n' +
        items.map((i) => `- ${i.productName} | Qtd: ${i.quantity}${i.size ? ` | Tamanho: ${i.size}` : ''}${i.color ? ` | Cor: ${i.color}` : ''}`).join('\n') +
        '\n\n'
      : ''
  const text = `Olá, ${nome_cliente}!\n\nSeu pedido foi confirmado com sucesso. Aqui está o resumo:\n\nPedido: #${numero_pedido}\nMarca: ${nome_marca}\nValor total: R$ ${valor_total}\nEndereço de entrega: ${endereco_entrega}\n\n${itemsText}O que acontece agora?\n1. O vendedor vai preparar e enviar seu pedido.\n2. Quando o pedido for enviado, você receberá o código de rastreio.\n\nAcompanhar pedido: ${trackOrderUrl}\n\nObrigado por escolher a Modify e apoiar marcas independentes.\n\nEquipe Modify`
  return {
    subject: `Pedido confirmado! Sua compra na Modify — #${numero_pedido}`,
    html,
    text,
  }
}

// Função auxiliar para gerar o template de email
function generateEmailTemplate(data: any) {
  const formattedTotal = new Intl.NumberFormat('pt-BR', { 
    style: 'currency', 
    currency: 'BRL' 
  }).format(data.totalAmount)
  
  const formattedSubtotal = new Intl.NumberFormat('pt-BR', { 
    style: 'currency', 
    currency: 'BRL' 
  }).format(data.subtotal)
  
  const formattedShipping = data.shippingCost ? new Intl.NumberFormat('pt-BR', { 
    style: 'currency', 
    currency: 'BRL' 
  }).format(data.shippingCost) : null
  
  const formattedDiscount = data.discountAmount ? new Intl.NumberFormat('pt-BR', { 
    style: 'currency', 
    currency: 'BRL' 
  }).format(data.discountAmount) : null

  const itemsHtml = data.items && data.items.length > 0 ? `
    <div class="items-list">
      <h3>Itens do Pedido:</h3>
      ${data.items.map((item: any) => {
        const itemTotal = new Intl.NumberFormat('pt-BR', { 
          style: 'currency', 
          currency: 'BRL' 
        }).format(item.price * item.quantity)
        const itemPrice = new Intl.NumberFormat('pt-BR', { 
          style: 'currency', 
          currency: 'BRL' 
        }).format(item.price)
        return `
          <div class="item">
            <p><strong>${item.product_name}</strong></p>
            <p>Quantidade: ${item.quantity} x ${itemPrice} = ${itemTotal}</p>
          </div>
        `
      }).join('')}
    </div>
  ` : ''

  const itemsText = data.items && data.items.length > 0 ? `
Itens do Pedido:
${data.items.map((item: any) => {
  const itemTotal = new Intl.NumberFormat('pt-BR', { 
    style: 'currency', 
    currency: 'BRL' 
  }).format(item.price * item.quantity)
  const itemPrice = new Intl.NumberFormat('pt-BR', { 
    style: 'currency', 
    currency: 'BRL' 
  }).format(item.price)
  return `- ${item.product_name}\n  Quantidade: ${item.quantity} x ${itemPrice} = ${itemTotal}`
}).join('\n')}
  ` : ''

  return {
    subject: `🎉 Nova Venda! Pedido #${data.orderNumber} - ${formattedTotal}`,
    html: `
      <!DOCTYPE html>
      <html>
      <head>
        <meta charset="utf-8">
        <meta name="viewport" content="width=device-width, initial-scale=1.0">
        <title>Nova Venda - Modify</title>
        <style>
          body { font-family: Arial, sans-serif; line-height: 1.6; color: #333; }
          .container { max-width: 800px; margin: 0 auto; padding: 20px; }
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
            <h2>Olá, ${data.sellerName || 'Vendedor'}!</h2>
            <p>Temos ótimas notícias! Você acabou de receber um novo pedido na Modify.</p>
            
            <div class="highlight-box">
              <p style="margin: 0; font-size: 16px;">Valor Total</p>
              <div class="amount">${formattedTotal}</div>
              <p style="margin: 0; opacity: 0.9;">Pedido #${data.orderNumber}</p>
            </div>
            
            <div class="order-info">
              <h3 style="margin-top: 0; color: #059669;">Detalhes do Pedido</h3>
              <p><strong>Número do Pedido:</strong> #${data.orderNumber}</p>
              <p><strong>Data:</strong> ${new Date(data.orderDate).toLocaleString('pt-BR', {
                day: '2-digit',
                month: '2-digit', 
                year: 'numeric',
                hour: '2-digit',
                minute: '2-digit',
                timeZone: 'America/Sao_Paulo'
              })}</p>
              <p><strong>Cliente:</strong> ${data.customerName || 'Cliente'}</p>
              <p><strong>Forma de Pagamento:</strong> 
                <span class="badge badge-info">${formatPaymentMethod(data.paymentMethod)}</span>
              </p>
              <p><strong>Status do Pagamento:</strong> 
                <span class="badge ${data.paymentStatus === 'PAID' ? 'badge-success' : 'badge-warning'}">${formatPaymentStatus(data.paymentStatus)}</span>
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
            
            ${(data.sellerCNPJ || data.sellerRazaoSocial || data.sellerInscricaoEstadual) ? `
              <div class="order-info" style="border-left-color: #8b5cf6;">
                <h4 style="margin-top: 0; color: #8b5cf6;">📄 Dados para Nota Fiscal:</h4>
                ${data.sellerRazaoSocial ? `<p><strong>Razão Social:</strong> ${data.sellerRazaoSocial}</p>` : ''}
                ${data.sellerCNPJ ? `<p><strong>CNPJ:</strong> ${formatCNPJ(data.sellerCNPJ)}</p>` : ''}
                ${data.sellerInscricaoEstadual ? `<p><strong>Inscrição Estadual/Municipal:</strong> ${data.sellerInscricaoEstadual}</p>` : ''}
                ${data.sellerEndereco ? `<p><strong>Endereço:</strong> ${data.sellerEndereco}</p>` : ''}
              </div>
            ` : ''}
            
            ${data.customerNotes ? `
              <div class="alert">
                <h4 style="margin-top: 0; color: #92400e;">📝 Observações do Cliente:</h4>
                <p style="margin-bottom: 0;">${data.customerNotes}</p>
              </div>
            ` : ''}
            
            <div style="text-align: center; margin: 30px 0;">
              <a href="${(data.appUrl || 'https://www.modifybr.com.br').replace(/\/$/, '')}/seller/orders?orderId=${data.orderId || data.orderNumber}" class="button">
                Ver Pedido Completo
              </a>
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
            <p>MODIFY PLATAFORMA DE MODA E TECNOLOGIA LTDA</p>
            <p>CNPJ: 62.671.289/0001-28</p>
            <p>© 2025 Modify. Todos os direitos reservados.</p>
            <p style="font-size: 12px; color: #999;">Este é um email automático, não responda.</p>
          </div>
        </div>
      </body>
      </html>
    `,
    text: `
🎉 NOVA VENDA! - Modify

Olá, ${data.sellerName || 'Vendedor'}!

Parabéns! Você acabou de receber um novo pedido na Modify.

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

VALOR TOTAL: ${formattedTotal}
Pedido #${data.orderNumber}

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

DETALHES DO PEDIDO:

Número do Pedido: #${data.orderNumber}
Data: ${new Date(data.orderDate).toLocaleString('pt-BR', { timeZone: 'America/Sao_Paulo' })}
Cliente: ${data.customerName || 'Cliente'}
Forma de Pagamento: ${formatPaymentMethod(data.paymentMethod)}
Status do Pagamento: ${formatPaymentStatus(data.paymentStatus)}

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

${(data.sellerCNPJ || data.sellerRazaoSocial || data.sellerInscricaoEstadual) ? `
📄 DADOS PARA NOTA FISCAL:

${data.sellerRazaoSocial ? `Razão Social: ${data.sellerRazaoSocial}` : ''}
${data.sellerCNPJ ? `CNPJ: ${formatCNPJ(data.sellerCNPJ)}` : ''}
${data.sellerInscricaoEstadual ? `Inscrição Estadual/Municipal: ${data.sellerInscricaoEstadual}` : ''}
${data.sellerEndereco ? `Endereço: ${data.sellerEndereco}` : ''}

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
` : ''}

${data.customerNotes ? `
📝 OBSERVAÇÕES DO CLIENTE:
${data.customerNotes}

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
` : ''}

📦 PRÓXIMOS PASSOS:

1. Confirme o pedido no painel do vendedor
2. Prepare os itens para envio
3. Atualize o status do pedido conforme o progresso
4. Mantenha o cliente informado sobre o andamento

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

Acesse o pedido completo em:
${(data.appUrl || 'https://www.modifybr.com.br').replace(/\/$/, '')}/seller/orders?orderId=${data.orderId || data.orderNumber}

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

💚 Obrigado por vender na Modify!

MODIFY PLATAFORMA DE MODA E TECNOLOGIA LTDA
CNPJ: 62.671.289/0001-28

© 2025 Modify. Todos os direitos reservados.
Este é um email automático, não responda.
    `
  }
}
