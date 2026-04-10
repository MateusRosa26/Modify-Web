/**
 * Edge Function: check-shipping-reminders (S8, S9, S10)
 * Lembretes ao seller: gerar etiqueta (12h), postar (30h), último aviso (44h).
 * Referência: pedido confirmado (pagamento aprovado), não NF-e.
 * Chamar por cron a cada 15 min.
 */

import 'jsr:@supabase/functions-js/edge-runtime.d.ts';
import { sellerShippingLabelReminderTemplate } from '../_shared/email/templates/seller-shipping-label-reminder.ts';
import { sellerPostReminderTemplate } from '../_shared/email/templates/seller-post-reminder.ts';
import { sellerPostReminderUrgentTemplate } from '../_shared/email/templates/seller-post-reminder-urgent.ts';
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
    const ms12 = 12 * 60 * 60 * 1000;
    const ms30 = 30 * 60 * 60 * 1000;
    const ms44 = 44 * 60 * 60 * 1000;
    const window = 15 * 60 * 1000; // 15 min window so cron catches each order once
    const t12max = new Date(now - ms12).toISOString();
    const t12min = new Date(now - ms12 - window).toISOString();
    const t30max = new Date(now - ms30).toISOString();
    const t30min = new Date(now - ms30 - window).toISOString();
    const t44max = new Date(now - ms44).toISOString();
    const t44min = new Date(now - ms44 - window).toISOString();

    const { data: orders, error: ordersError } = await supabase
      .from('orders')
      .select('id, order_number, seller_id, updated_at')
      .in('status', ['PAYMENT_CONFIRMED', 'IN_PRODUCTION', 'READY_TO_SHIP'])
      .eq('payment_status', 'PAID');

    if (ordersError || !orders?.length) {
      return new Response(JSON.stringify({ success: true, sent: { s8: 0, s9: 0, s10: 0 } }), {
        status: 200,
        headers: getCorsHeaders(),
      });
    }

    const orderIds = orders.map((o: { id: string }) => o.id);
    const { data: shipments } = await supabase
      .from('order_shipments')
      .select('order_id, me_label_id, status')
      .in('order_id', orderIds);

    const hasLabel = new Set<string>();
    const posted = new Set<string>();
    for (const s of shipments || []) {
      const oid = (s as { order_id: string }).order_id;
      if ((s as { me_label_id?: string }).me_label_id) hasLabel.add(oid);
      if ((s as { status?: string }).status === 'POSTED') posted.add(oid);
    }

    let s8Sent = 0, s9Sent = 0, s10Sent = 0;
    const orderUrlBase = `${APP_URL.replace(/\/$/, '')}/vendedor/pedidos`;

    for (const order of orders) {
      if (posted.has(order.id)) continue;
      const updatedAt = order.updated_at || order.created_at;
      if (!updatedAt) continue;

      const { data: seller } = await supabase
        .from('seller_profiles')
        .select('user_id')
        .eq('id', order.seller_id)
        .maybeSingle();
      if (!seller) continue;

      const { data: { user } } = await supabase.auth.admin.getUserById(seller.user_id);
      if (!user?.email) continue;

      const nome_seller = user.user_metadata?.name || user.email?.split('@')[0] || 'Vendedor';
      const orderUrl = `${orderUrlBase}?orderId=${order.id}`;

      if (updatedAt <= t12max && updatedAt > t12min) {
        const email = sellerShippingLabelReminderTemplate({ nome_seller, numero_pedido: order.order_number, orderUrl });
        const { error: e } = await supabase.functions.invoke('send-email', {
          body: { to: user.email, subject: email.subject, html: email.html, text: email.text },
        });
        if (!e) {
          s8Sent++;
          await insertNotification(supabase, {
            user_id: seller.user_id,
            type: 'shipping_reminder',
            title: `Gere a etiqueta do pedido #${order.order_number}`,
            body: 'O pedido foi confirmado há 12h. Gere a etiqueta para enviar.',
            action_url: orderUrl,
            metadata: { order_id: order.id, order_number: order.order_number },
            idempotency_key: `ship_remind_12h_${order.id}`,
          });
        }
      }

      if (!hasLabel.has(order.id)) {
        if (updatedAt <= t30max && updatedAt > t30min) {
          const status_etiqueta = hasLabel.has(order.id) ? 'Gerada' : 'Pendente';
          const email = sellerPostReminderTemplate({ nome_seller, numero_pedido: order.order_number, status_etiqueta, orderUrl });
          const { error: e } = await supabase.functions.invoke('send-email', {
            body: { to: user.email, subject: email.subject, html: email.html, text: email.text },
          });
          if (!e) {
            s9Sent++;
            await insertNotification(supabase, {
              user_id: seller.user_id,
              type: 'shipping_reminder',
              title: `Poste o pedido #${order.order_number}`,
              body: 'O pedido foi confirmado há 30h. Prazo de postagem está se esgotando.',
              action_url: orderUrl,
              metadata: { order_id: order.id, order_number: order.order_number },
              idempotency_key: `ship_remind_30h_${order.id}`,
            });
          }
        }
        if (updatedAt <= t44max && updatedAt > t44min) {
          const email = sellerPostReminderUrgentTemplate({ nome_seller, numero_pedido: order.order_number, orderUrl });
          const { error: e } = await supabase.functions.invoke('send-email', {
            body: { to: user.email, subject: email.subject, html: email.html, text: email.text },
          });
          if (!e) {
            s10Sent++;
            await insertNotification(supabase, {
              user_id: seller.user_id,
              type: 'shipping_reminder',
              title: `URGENTE: Poste o pedido #${order.order_number}`,
              body: 'Faltam apenas 4h para o prazo de postagem vencer!',
              action_url: orderUrl,
              metadata: { order_id: order.id, order_number: order.order_number },
              idempotency_key: `ship_remind_44h_${order.id}`,
            });
          }
        }
      }
    }

    return new Response(
      JSON.stringify({ success: true, sent: { s8: s8Sent, s9: s9Sent, s10: s10Sent } }),
      { status: 200, headers: getCorsHeaders() }
    );
  } catch (e) {
    console.error('[check-shipping-reminders]', e);
    return new Response(JSON.stringify({ success: false, error: String(e) }), {
      status: 500,
      headers: getCorsHeaders(),
    });
  }
});
