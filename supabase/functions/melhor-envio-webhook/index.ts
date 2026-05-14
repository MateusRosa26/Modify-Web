/**
 * Edge Function: melhor-envio-webhook
 * Recebe webhooks do Melhor Envio (eventos de etiqueta).
 * Eventos usados: order.posted (B6 - pedido enviado) e order.delivered (B8 - pedido entregue).
 * Configurar no painel do Melhor Envio a URL: https://<project>.supabase.co/functions/v1/melhor-envio-webhook
 */

import 'jsr:@supabase/functions-js/edge-runtime.d.ts';
import { buyerOrderShippedTemplate } from '../_shared/email/templates/buyer-order-shipped.ts';
import { sellerShipmentConfirmedTemplate } from '../_shared/email/templates/seller-shipment-confirmed.ts';
import { buyerOrderDeliveredTemplate } from '../_shared/email/templates/buyer-order-delivered.ts';
import { sellerOrderDeliveredTemplate } from '../_shared/email/templates/seller-order-delivered.ts';
import { APP_URL } from '../_shared/email/layout.ts';
import { insertNotification } from '../_shared/notifications.ts';

const SUPABASE_URL = Deno.env.get('SUPABASE_URL')!;
const SUPABASE_SERVICE_ROLE_KEY = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;

function getCorsHeaders() {
  return {
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
    'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
    'Content-Type': 'application/json',
  };
}

Deno.serve(async (req: Request) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { status: 204, headers: getCorsHeaders() });
  }
  if (req.method !== 'POST') {
    return new Response(JSON.stringify({ success: false, error: 'Method not allowed' }), {
      status: 405,
      headers: getCorsHeaders(),
    });
  }

  try {
    const payload = await req.json().catch(() => ({}));
    const event = payload.event ?? payload.type ?? payload.topic ?? payload.status;
    if (!event || !['order.posted', 'order.delivered'].includes(event)) {
      return new Response(
        JSON.stringify({ success: true, message: 'Evento ignorado', event }),
        { status: 200, headers: getCorsHeaders() }
      );
    }

    const { createClient } = await import('jsr:@supabase/supabase-js@2');
    const supabase = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY);

    const data = payload.data ?? payload;
    const meOrderId = String(data.orderId ?? data.order_id ?? data.id ?? payload.order_id ?? '').trim();
    const trackingCode = (data.tracking_code ?? data.tracking ?? '').toString().trim();
    const carrier = data.carrier ?? data.transportadora ?? 'Transportadora';
    const estimatedDelivery = data.estimated_delivery ?? data.previsao ?? 'Consulte o rastreio';

    let order_id: string | null = null;
    const uuidRegex = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
    if (payload.order_id && uuidRegex.test(String(payload.order_id))) {
      order_id = payload.order_id;
    }
    let shipmentRow: { order_id: string; me_service_name?: string } | null = null;
    if (!order_id && meOrderId) {
      const { data: row } = await supabase
        .from('order_shipments')
        .select('order_id, me_service_name')
        .or(`me_order_id.eq.${meOrderId},me_label_id.eq.${meOrderId}`)
        .limit(1)
        .maybeSingle();
      if (row) {
        shipmentRow = row as { order_id: string; me_service_name?: string };
        order_id = shipmentRow.order_id;
      }
    }
    if (order_id && !shipmentRow) {
      const { data: row } = await supabase
        .from('order_shipments')
        .select('order_id, me_service_name')
        .eq('order_id', order_id)
        .limit(1)
        .maybeSingle();
      if (row) shipmentRow = row as { order_id: string; me_service_name?: string };
    }

    if (!order_id) {
      console.warn('[melhor-envio-webhook] Não foi possível mapear payload para order_id:', { event, payload });
      return new Response(
        JSON.stringify({ success: false, error: 'order_id não identificado no payload' }),
        { status: 200, headers: getCorsHeaders() }
      );
    }

    const { data: order, error: orderError } = await supabase
      .from('orders')
      .select('id, order_number, user_id, seller_id')
      .eq('id', order_id)
      .single();

    if (orderError || !order) {
      return new Response(JSON.stringify({ success: false, error: 'Pedido não encontrado' }), {
        status: 200,
        headers: getCorsHeaders(),
      });
    }

    const { data: { user: buyer } } = await supabase.auth.admin.getUserById(order.user_id);
    if (!buyer?.email) {
      return new Response(JSON.stringify({ success: false, error: 'Comprador sem email' }), {
        status: 200,
        headers: getCorsHeaders(),
      });
    }

    const { data: seller } = await supabase
      .from('seller_profiles')
      .select('brand_name, user_id')
      .eq('id', order.seller_id)
      .maybeSingle();

    const nome_cliente = buyer.user_metadata?.name || buyer.email?.split('@')[0] || 'Cliente';
    const nome_marca = seller?.brand_name || 'Loja';

    if (event === 'order.posted') {
      await supabase.from('orders').update({ status: 'SHIPPED', updated_at: new Date().toISOString() }).eq('id', order.id);
      const shipmentUpdate: Record<string, unknown> = { status: 'POSTED', updated_at: new Date().toISOString() };
      if (trackingCode) {
        shipmentUpdate.me_tracking_code = trackingCode;
      }
      const { error: shipErr } = await supabase.from('order_shipments').update(shipmentUpdate).eq('order_id', order.id);
      if (shipErr) console.warn('[melhor-envio-webhook] order_shipments update error:', shipErr.message);

      const codigo_rastreio = trackingCode || 'N/A';
      const trackUrl = codigo_rastreio !== 'N/A' ? `https://www.melhorenvio.com.br/rastreio/${codigo_rastreio}` : `${APP_URL}/minha-conta/pedidos`;
      const transportadora = (shipmentRow?.me_service_name || carrier) || 'Transportadora';

      const b6 = buyerOrderShippedTemplate({
        nome_cliente,
        numero_pedido: order.order_number,
        nome_marca,
        transportadora,
        codigo_rastreio,
        previsao_entrega: estimatedDelivery,
        trackUrl,
      });
      const { error: sendErr } = await supabase.functions.invoke('send-email', {
        body: { to: buyer.email, subject: b6.subject, html: b6.html, text: b6.text },
      });
      if (sendErr) console.error('[melhor-envio-webhook] B6 send error:', sendErr);

      if (seller?.user_id) {
        const { data: { user: sellerUser } } = await supabase.auth.admin.getUserById(seller.user_id);
        if (sellerUser?.email) {
          const nome_seller = sellerUser.user_metadata?.name || sellerUser.email?.split('@')[0] || 'Vendedor';
          const orderUrl = `${APP_URL.replace(/\/$/, '')}/vendedor/pedidos?orderId=${order.id}`;
          const previsao = estimatedDelivery || 'Consulte o rastreio';
          const s11 = sellerShipmentConfirmedTemplate({
            nome_seller,
            numero_pedido: order.order_number,
            codigo_rastreio,
            previsao_entrega: previsao,
            orderUrl,
          });
          const { error: s11Err } = await supabase.functions.invoke('send-email', {
            body: { to: sellerUser.email, subject: s11.subject, html: s11.html, text: s11.text },
          });
          if (s11Err) console.error('[melhor-envio-webhook] S11 send error:', s11Err);
        }
      }

      // Notificações in-app: shipped
      await insertNotification(supabase, {
        user_id: order.user_id,
        type: 'order_shipped',
        title: `Pedido #${order.order_number} enviado!`,
        body: `Acompanhe pelo código: ${trackingCode || 'em breve'}`,
        action_url: `/minha-conta/pedidos/${order.id}`,
        metadata: { order_id: order.id, order_number: order.order_number, tracking_code: trackingCode },
        idempotency_key: `shipped_${order.id}`,
      });

      return new Response(JSON.stringify({ success: true, sent: ['B6', 'S11'] }), { status: 200, headers: getCorsHeaders() });
    }

    if (event === 'order.delivered') {
      const deliveredAt = data.delivered_at ?? data.delivery_date ?? data.data_entrega ?? new Date().toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit', year: 'numeric' });
      const dataEntrega = typeof deliveredAt === 'string' ? deliveredAt : new Date().toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit', year: 'numeric' });
      await supabase.from('orders').update({ status: 'DELIVERED', updated_at: new Date().toISOString() }).eq('id', order.id);
      // Atualizar shipment status e garantir que tracking code esteja salvo
      const deliveredShipmentUpdate: Record<string, unknown> = { status: 'DELIVERED', updated_at: new Date().toISOString() };
      if (trackingCode) {
        deliveredShipmentUpdate.me_tracking_code = trackingCode;
      }
      await supabase.from('order_shipments').update(deliveredShipmentUpdate).eq('order_id', order.id);

      const reviewUrl = `${APP_URL}/minha-conta/pedidos/${order.id}`;
      const b8 = buyerOrderDeliveredTemplate({ nome_cliente, numero_pedido: order.order_number, nome_marca, reviewUrl });
      const { error: sendErr } = await supabase.functions.invoke('send-email', {
        body: { to: buyer.email, subject: b8.subject, html: b8.html, text: b8.text },
      });
      if (sendErr) console.error('[melhor-envio-webhook] B8 send error:', sendErr);

      if (seller?.user_id) {
        const { data: { user: sellerUser } } = await supabase.auth.admin.getUserById(seller.user_id);
        if (sellerUser?.email) {
          const nome_seller = sellerUser.user_metadata?.name || sellerUser.email?.split('@')[0] || 'Vendedor';
          const salesUrl = `${APP_URL.replace(/\/$/, '')}/vendedor`;
          const s12 = sellerOrderDeliveredTemplate({
            nome_seller,
            numero_pedido: order.order_number,
            nome_cliente,
            data_entrega: dataEntrega,
            salesUrl,
          });
          const { error: s12Err } = await supabase.functions.invoke('send-email', {
            body: { to: sellerUser.email, subject: s12.subject, html: s12.html, text: s12.text },
          });
          if (s12Err) console.error('[melhor-envio-webhook] S12 send error:', s12Err);
        }
      }

      // Notificações in-app: delivered (buyer + seller)
      await insertNotification(supabase, {
        user_id: order.user_id,
        type: 'order_delivered',
        title: `Pedido #${order.order_number} entregue!`,
        body: `Entregue em ${dataEntrega}. Avalie sua compra!`,
        action_url: `/minha-conta/pedidos/${order.id}`,
        metadata: { order_id: order.id, order_number: order.order_number },
        idempotency_key: `delivered_buyer_${order.id}`,
      });
      if (seller?.user_id) {
        await insertNotification(supabase, {
          user_id: seller.user_id,
          type: 'order_delivered',
          title: `Pedido #${order.order_number} entregue`,
          body: `O cliente ${nome_cliente} recebeu o pedido`,
          action_url: `/vendedor/pedidos?orderId=${order.id}`,
          metadata: { order_id: order.id, order_number: order.order_number },
          idempotency_key: `delivered_seller_${order.id}`,
        });
      }

      return new Response(JSON.stringify({ success: true, sent: ['B8', 'S12'] }), { status: 200, headers: getCorsHeaders() });
    }

    return new Response(JSON.stringify({ success: true }), { status: 200, headers: getCorsHeaders() });
  } catch (e) {
    console.error('[melhor-envio-webhook]', e);
    return new Response(JSON.stringify({ success: false, error: String(e) }), {
      status: 500,
      headers: getCorsHeaders(),
    });
  }
});
