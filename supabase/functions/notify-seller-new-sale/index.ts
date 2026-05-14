/**
 * Edge Function: notify-seller-new-sale
 * Envia email automático para o vendedor quando uma nova venda é criada (S6)
 * e confirmação de pedido para o comprador (B4).
 * Disparada por Database Trigger/Webhook
 */

import 'jsr:@supabase/functions-js/edge-runtime.d.ts';
import { sellerNewSaleTemplate } from '../_shared/email/templates/seller-new-sale.ts';
import { buyerOrderConfirmationTemplate } from '../_shared/email/templates/buyer-order-confirmation.ts';
import { APP_URL } from '../_shared/email/layout.ts';
import { insertNotification } from '../_shared/notifications.ts';

const SUPABASE_URL = Deno.env.get('SUPABASE_URL')!;
const SUPABASE_SERVICE_ROLE_KEY = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;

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

Deno.serve(async (req: Request) => {
  const corsHeaders = {
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
    'Content-Type': 'application/json',
  };

  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  try {
    console.log('[notify-seller-new-sale] Iniciando notificação...');

    // Parse webhook payload
    const payload = await req.json();
    console.log('[notify-seller-new-sale] Payload recebido:', payload.type);

    // Extrair dados do pedido
    const order: OrderRecord = payload.record || payload.new_record || payload;

    if (!order || !order.id) {
      console.error('[notify-seller-new-sale] Dados de pedido inválidos');
      return new Response(
        JSON.stringify({ success: false, error: 'Dados de pedido inválidos' }),
        { status: 400, headers: corsHeaders }
      );
    }

    console.log('[notify-seller-new-sale] Pedido:', {
      id: order.id,
      order_number: order.order_number,
      seller_id: order.seller_id,
      total_amount: order.total_amount,
      status: order.status,
      payment_status: order.payment_status,
    });

    // Verificar se é uma nova venda confirmada ou pagamento aprovado
    const validStatuses = ['PAYMENT_CONFIRMED', 'IN_PRODUCTION', 'READY_TO_SHIP', 'SHIPPED', 'DELIVERED', 'COMPLETED'];

    const shouldNotify =
      (payload.type === 'INSERT' && validStatuses.includes(order.status)) ||
      (payload.type === 'UPDATE' &&
        payload.old_record?.payment_status !== 'PAID' &&
        order.payment_status === 'PAID');

    if (!shouldNotify) {
      console.log('[notify-seller-new-sale] Notificação não necessária para este evento. Status:', order.status);
      return new Response(
        JSON.stringify({ success: true, message: 'Notificação não necessária', status: order.status }),
        { status: 200, headers: corsHeaders }
      );
    }

    // Criar cliente Supabase
    const { createClient } = await import('jsr:@supabase/supabase-js@2');
    const supabase = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY);

    // Garantir que temos billing_address_id (pode não vir no payload do trigger)
    if (!(order as any).billing_address_id) {
      const { data: orderRow } = await supabase.from('orders').select('billing_address_id').eq('id', order.id).maybeSingle();
      if (orderRow) (order as any).billing_address_id = orderRow.billing_address_id;
    }

    // Buscar informações do vendedor
    console.log('[notify-seller-new-sale] Buscando dados do vendedor...');
    const { data: seller, error: sellerError } = await supabase
      .from('seller_profiles')
      .select('brand_name, user_id, cnpj, razao_social, inscricao_estadual_municipal, endereco_completo')
      .eq('id', order.seller_id)
      .single();

    if (sellerError || !seller) {
      console.error('[notify-seller-new-sale] Erro ao buscar vendedor:', sellerError);
      return new Response(
        JSON.stringify({ success: false, error: 'Vendedor não encontrado' }),
        { status: 404, headers: corsHeaders }
      );
    }

    // Buscar email do vendedor
    console.log('[notify-seller-new-sale] Buscando email do vendedor...');
    const { data: { user: sellerUser }, error: userError } = await supabase.auth.admin.getUserById(seller.user_id);

    if (userError || !sellerUser?.email) {
      console.error('[notify-seller-new-sale] Erro ao buscar email do vendedor:', userError);
      return new Response(
        JSON.stringify({ success: false, error: 'Email do vendedor não encontrado' }),
        { status: 404, headers: corsHeaders }
      );
    }

    // Buscar informações do cliente
    console.log('[notify-seller-new-sale] Buscando dados do cliente...');
    const { data: { user: customerUser } } = await supabase.auth.admin.getUserById(order.user_id);

    // Buscar itens do pedido
    console.log('[notify-seller-new-sale] Buscando itens do pedido...');
    const { data: orderItems } = await supabase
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
      .eq('order_id', order.id);

    const items = orderItems?.map((item: any) => ({
      productName: item.products?.name || 'Produto',
      quantity: item.quantity,
      price: item.unit_price,
      size: item.selected_size ?? undefined,
      color: item.selected_color ?? undefined,
    })) || [];

    console.log('[notify-seller-new-sale] Itens encontrados:', items.length);

    const orderUrl = `${APP_URL.replace(/\/$/, '')}/vendedor/pedidos?orderId=${order.id}`;

    // S6: Email para o vendedor
    const s6 = sellerNewSaleTemplate({
      orderNumber: order.order_number,
      sellerName: seller.brand_name,
      customerName: customerUser?.user_metadata?.name || customerUser?.email?.split('@')[0],
      totalAmount: order.total_amount,
      subtotal: order.subtotal,
      shippingCost: order.shipping_cost,
      discountAmount: order.discount_amount,
      orderDate: order.order_date || (order as any).created_at,
      paymentMethod: order.payment_method,
      paymentStatus: order.payment_status,
      items: items.map((i) => ({ productName: i.productName, quantity: i.quantity, price: i.price })),
      customerNotes: order.customer_notes,
      orderUrl,
    });

    console.log('[notify-seller-new-sale] Enviando email para:', sellerUser.email);

    const { data: emailResult, error: emailError } = await supabase.functions.invoke('send-email', {
      body: {
        to: sellerUser.email,
        subject: s6.subject,
        html: s6.html,
        text: s6.text,
      },
    });

    if (emailError) {
      console.error('[notify-seller-new-sale] Erro ao enviar email:', emailError);
      return new Response(
        JSON.stringify({ success: false, error: 'Erro ao enviar email', details: emailError }),
        { status: 500, headers: corsHeaders }
      );
    }

    console.log('[notify-seller-new-sale] Email enviado ao vendedor.');

    // Notificação in-app para o vendedor
    await insertNotification(supabase, {
      user_id: seller.user_id,
      type: 'new_order',
      title: `Nova venda! Pedido #${order.order_number}`,
      body: `${items.length} ${items.length === 1 ? 'item' : 'itens'} — R$ ${order.total_amount.toFixed(2).replace('.', ',')}`,
      action_url: `/vendedor/pedidos?orderId=${order.id}`,
      metadata: { order_id: order.id, order_number: order.order_number },
      idempotency_key: `order_${order.id}`,
    });

    // B4: Enviar confirmação de pedido ao comprador (mesmo gatilho)
    const buyerEmail = customerUser?.email;
    if (buyerEmail) {
      const nomeCliente = customerUser?.user_metadata?.name || buyerEmail.split('@')[0] || 'Cliente';
      const valorTotal = new Intl.NumberFormat('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(order.total_amount);
      let enderecoEntrega = 'Endereço não informado';
      const orderWithAddress = order as OrderRecord & { billing_address_id?: string };
      if (orderWithAddress.billing_address_id) {
        const { data: addr } = await supabase
          .from('addresses')
          .select('street_address, number, address_line_2, neighborhood, city, state, postal_code, country, recipient_name')
          .eq('id', orderWithAddress.billing_address_id)
          .maybeSingle();
        if (addr) {
          // Estrutura em 4 linhas para o formatter 2-linhas do template:
          // [rua+num, bairro+complemento, cidade-UF, CEP]
          const streetWithNumber = addr.number
            ? `${addr.street_address}, ${addr.number}`
            : addr.street_address;
          const neighborhoodLine = [addr.neighborhood, addr.address_line_2].filter(Boolean).join(' - ');
          const cityState = [addr.city, addr.state].filter(Boolean).join(' - ');
          const lines = [
            streetWithNumber,
            neighborhoodLine || null,
            cityState || null,
            addr.postal_code || null,
          ].filter(Boolean);
          const recipientPrefix = addr.recipient_name ? `${addr.recipient_name}\n` : '';
          enderecoEntrega = recipientPrefix + lines.join('\n');
        }
      }
      const trackOrderUrl = `${APP_URL}/minha-conta/pedidos/${order.id}`;
      const b4Items = items.map((i) => ({
        productName: i.productName,
        quantity: i.quantity,
        size: i.size,
        color: i.color,
      }));
      const b4 = buyerOrderConfirmationTemplate({
        nome_cliente: nomeCliente,
        numero_pedido: order.order_number,
        nome_marca: seller.brand_name || 'Loja',
        valor_total: valorTotal,
        endereco_entrega: enderecoEntrega,
        trackOrderUrl,
        items: b4Items,
      });
      const { error: b4Error } = await supabase.functions.invoke('send-email', {
        body: { to: buyerEmail, subject: b4.subject, html: b4.html, text: b4.text },
      });
      if (b4Error) console.error('[notify-seller-new-sale] Erro ao enviar B4 ao comprador:', b4Error);
      else console.log('[notify-seller-new-sale] B4 enviado ao comprador.');

      // Notificação in-app para o comprador
      await insertNotification(supabase, {
        user_id: order.user_id,
        type: 'payment_confirmed',
        title: `Pedido #${order.order_number} confirmado!`,
        body: `Sua compra na ${seller.brand_name || 'Loja'} foi confirmada`,
        action_url: `/minha-conta/pedidos/${order.id}`,
        metadata: { order_id: order.id, order_number: order.order_number, brand_name: seller.brand_name },
        idempotency_key: `order_${order.id}`,
      });
    }

    return new Response(
      JSON.stringify({
        success: true,
        message: 'Notificação enviada com sucesso',
        email_sent_to: sellerUser.email,
        order_number: order.order_number,
      }),
      { status: 200, headers: corsHeaders }
    );
  } catch (error) {
    console.error('[notify-seller-new-sale] Erro inesperado:', error);
    return new Response(
      JSON.stringify({
        success: false,
        error: error instanceof Error ? error.message : 'Erro desconhecido',
        stack: error instanceof Error ? error.stack : undefined,
      }),
      { status: 500, headers: corsHeaders }
    );
  }
});
