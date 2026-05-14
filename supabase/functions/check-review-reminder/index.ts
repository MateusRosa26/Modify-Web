/**
 * Edge Function: check-review-reminder (B10)
 * Lembrete ao comprador: avaliar a compra 5 dias após a entrega.
 * Critério: orders.status = DELIVERED, updated_at há 5 dias (proxy da data de entrega), sem avaliação em product_reviews.
 * Chamar por cron (ex.: 1x/dia). Envio único por pedido (janela de 24h para evitar duplicata).
 */

import 'jsr:@supabase/functions-js/edge-runtime.d.ts';
import { buyerReviewReminderTemplate } from '../_shared/email/templates/buyer-review-reminder.ts';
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
    const { createClient } = await import('jsr:@supabase/supabase-js@2');
    const supabase = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY);

    const now = Date.now();
    const fiveDaysAgo = new Date(now - 5 * 24 * 60 * 60 * 1000).toISOString();
    const sixDaysAgo = new Date(now - 6 * 24 * 60 * 60 * 1000).toISOString();

    const { data: orders, error: ordersError } = await supabase
      .from('orders')
      .select('id, order_number, user_id, seller_id, updated_at')
      .eq('status', 'DELIVERED')
      .lte('updated_at', fiveDaysAgo)
      .gt('updated_at', sixDaysAgo);

    if (ordersError || !orders?.length) {
      return new Response(JSON.stringify({ success: true, sent: 0 }), {
        status: 200,
        headers: getCorsHeaders(),
      });
    }

    const orderIds = orders.map((o: { id: string }) => o.id);
    const { data: reviews } = await supabase
      .from('product_reviews')
      .select('order_id')
      .in('order_id', orderIds);

    const orderIdsWithReview = new Set((reviews || []).map((r: { order_id: string }) => r.order_id));
    const eligible = orders.filter((o: { id: string }) => !orderIdsWithReview.has(o.id));

    let sent = 0;
    for (const order of eligible) {
      const { data: { user: buyer } } = await supabase.auth.admin.getUserById(order.user_id);
      if (!buyer?.email) continue;

      const { data: seller } = await supabase
        .from('seller_profiles')
        .select('brand_name')
        .eq('id', order.seller_id)
        .maybeSingle();

      const nome_cliente = buyer.user_metadata?.name || buyer.email?.split('@')[0] || 'Cliente';
      const nome_marca = seller?.brand_name || 'Loja';
      const reviewPath = `/minha-conta/pedidos/${order.id}`;
      const reviewUrl = `${APP_URL.replace(/\/$/, '')}${reviewPath}`;

      const email = buyerReviewReminderTemplate({ nome_cliente, numero_pedido: order.order_number, nome_marca, reviewUrl });
      const { error: sendErr } = await supabase.functions.invoke('send-email', {
        body: { to: buyer.email, subject: email.subject, html: email.html, text: email.text },
      });
      if (!sendErr) {
        sent++;
        await insertNotification(supabase, {
          user_id: order.user_id,
          type: 'review_reminder',
          title: `Avalie sua compra na ${nome_marca}`,
          body: `Como foi o pedido #${order.order_number}? Sua opinião ajuda outros compradores.`,
          action_url: reviewPath,
          metadata: { order_id: order.id, order_number: order.order_number, brand_name: nome_marca },
          idempotency_key: `review_${order.id}`,
        });
      }
    }

    return new Response(
      JSON.stringify({ success: true, sent, total_eligible: eligible.length }),
      { status: 200, headers: getCorsHeaders() }
    );
  } catch (e) {
    console.error('[check-review-reminder]', e);
    return new Response(JSON.stringify({ success: false, error: String(e) }), {
      status: 500,
      headers: getCorsHeaders(),
    });
  }
});
