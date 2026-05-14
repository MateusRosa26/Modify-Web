/**
 * Edge Function: notify-order-cancellation (S13 + B9)
 * Dispara quando o pedido é cancelado ou entra em devolução (status do pedido).
 * Envia S13 ao seller e B9 ao buyer.
 * Chamada por webhook/trigger ao atualizar orders (status CANCELLED ou REFUNDED / payment_status REFUNDED|PARTIALLY_REFUNDED).
 * Motivo: campo ainda não existe na plataforma — usar texto genérico (ver docs/MENSAGERIA_ONDA2_SPEC.md).
 */

import 'jsr:@supabase/functions-js/edge-runtime.d.ts';
import { sellerOrderCancellationTemplate } from '../_shared/email/templates/seller-order-cancellation.ts';
import { buyerOrderUpdateCancellationTemplate } from '../_shared/email/templates/buyer-order-update-cancellation.ts';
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
  if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: getCorsHeaders() });
  if (req.method !== 'POST') {
    return new Response(JSON.stringify({ success: false, error: 'Method not allowed' }), {
      status: 405,
      headers: getCorsHeaders(),
    });
  }

  try {
    const body = await req.json().catch(() => ({}));
    const record = body.record ?? body.payload?.record ?? body;
    const order_id = record.id ?? body.order_id ?? record.order_id;
    const newStatus = record.status ?? body.status;
    const paymentStatus = record.payment_status ?? body.payment_status;

    const isCancelled = newStatus === 'CANCELLED';
    const isRefund = newStatus === 'REFUNDED' || paymentStatus === 'REFUNDED' || paymentStatus === 'PARTIALLY_REFUNDED';
    if (!order_id || (!isCancelled && !isRefund)) {
      return new Response(
        JSON.stringify({ success: true, skipped: true, reason: 'Não é cancelamento nem devolução' }),
        { status: 200, headers: getCorsHeaders() }
      );
    }

    const { createClient } = await import('jsr:@supabase/supabase-js@2');
    const supabase = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY);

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

    const tipo_evento_seller: 'Cancelado' | 'Devolução solicitada' = isCancelled ? 'Cancelado' : 'Devolução solicitada';
    const tipo_evento_buyer: 'Cancelado' | 'Devolução em andamento' = isCancelled ? 'Cancelado' : 'Devolução em andamento';
    const motivo = ''; // Campo motivo ainda não existe na plataforma — ver spec.

    const { data: seller } = await supabase
      .from('seller_profiles')
      .select('user_id')
      .eq('id', order.seller_id)
      .maybeSingle();

    if (seller?.user_id) {
      const { data: { user: sellerUser } } = await supabase.auth.admin.getUserById(seller.user_id);
      if (sellerUser?.email) {
        const nome_seller = sellerUser.user_metadata?.name || sellerUser.email?.split('@')[0] || 'Vendedor';
        const orderUrl = `${APP_URL.replace(/\/$/, '')}/vendedor/pedidos?orderId=${order.id}`;
        const s13 = sellerOrderCancellationTemplate({
          nome_seller,
          numero_pedido: order.order_number,
          tipo_evento: tipo_evento_seller,
          motivo: motivo || undefined,
          orderUrl,
        });
        await supabase.functions.invoke('send-email', {
          body: {
            to: sellerUser.email,
            subject: s13.subject,
            html: s13.html,
            text: s13.text,
          },
        });
      }
    }

    const { data: { user: buyer } } = await supabase.auth.admin.getUserById(order.user_id);
    if (buyer?.email) {
      const nome_cliente = buyer.user_metadata?.name || buyer.email?.split('@')[0] || 'Cliente';
      const trackOrderUrl = `${APP_URL.replace(/\/$/, '')}/minha-conta/pedidos/${order.id}`;
      const b9 = buyerOrderUpdateCancellationTemplate({
        nome_cliente,
        numero_pedido: order.order_number,
        tipo_evento: tipo_evento_buyer,
        trackOrderUrl,
      });
      await supabase.functions.invoke('send-email', {
        body: {
          to: buyer.email,
          subject: b9.subject,
          html: b9.html,
          text: b9.text,
        },
      });
    }

    // Notificações in-app
    if (seller?.user_id) {
      await insertNotification(supabase, {
        user_id: seller.user_id,
        type: 'order_cancelled',
        title: `Pedido #${order.order_number} ${isCancelled ? 'cancelado' : 'em devolução'}`,
        action_url: `/vendedor/pedidos?orderId=${order.id}`,
        metadata: { order_id: order.id, order_number: order.order_number },
        idempotency_key: `cancel_seller_${order.id}`,
      });
    }
    await insertNotification(supabase, {
      user_id: order.user_id,
      type: 'order_cancelled',
      title: `Pedido #${order.order_number} ${isCancelled ? 'cancelado' : 'em devolução'}`,
      action_url: `/minha-conta/pedidos/${order.id}`,
      metadata: { order_id: order.id, order_number: order.order_number },
      idempotency_key: `cancel_buyer_${order.id}`,
    });

    return new Response(JSON.stringify({ success: true, sent: ['S13', 'B9'] }), {
      status: 200,
      headers: getCorsHeaders(),
    });
  } catch (e) {
    console.error('[notify-order-cancellation]', e);
    return new Response(JSON.stringify({ success: false, error: String(e) }), {
      status: 500,
      headers: getCorsHeaders(),
    });
  }
});
