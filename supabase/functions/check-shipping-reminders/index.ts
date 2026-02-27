/**
 * Edge Function: check-shipping-reminders (S8, S9, S10)
 * Lembretes ao seller: gerar etiqueta (12h), postar (30h), último aviso (44h).
 * Referência: pedido confirmado (pagamento aprovado), não NF-e.
 * Chamar por cron a cada 15 min.
 */

import 'jsr:@supabase/functions-js/edge-runtime.d.ts';

const SUPABASE_URL = Deno.env.get('SUPABASE_URL')!;
const SUPABASE_SERVICE_ROLE_KEY = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
const APP_URL = Deno.env.get('VITE_APP_URL') || Deno.env.get('APP_URL') || 'https://www.modifybr.com';

function getCorsHeaders() {
  return {
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
    'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
    'Content-Type': 'application/json',
  };
}

const esc = (s: string) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

function buildS8Html(data: { nome_seller: string; numero_pedido: string; orderUrl: string }) {
  return `
    <h2>Olá, ${esc(data.nome_seller)}!</h2>
    <p>O pedido #${esc(data.numero_pedido)} foi confirmado há 12 horas. O próximo passo é gerar a etiqueta de envio para que o produto chegue ao seu cliente.</p>
    <p>Lembre-se: a meta é que o pedido seja postado em até 48 horas após a compra.</p>
    <div style="text-align: center;">
      <a href="${esc(data.orderUrl)}" style="display:inline-block;background:#7EBFE6;color:white !important;padding:12px 24px;text-decoration:none;border-radius:6px;margin:16px 0;font-weight:600;">Gerar etiqueta de envio</a>
    </div>
    <p>Equipe Modify</p>
  `;
}

function buildS9Html(data: { nome_seller: string; numero_pedido: string; status_etiqueta: string; orderUrl: string }) {
  return `
    <h2>Olá, ${esc(data.nome_seller)}.</h2>
    <p>O pedido #${esc(data.numero_pedido)} ainda não foi postado. O prazo recomendado de 48 horas está se aproximando.</p>
    <p>Envios dentro do prazo são essenciais para boas avaliações e para a visibilidade da sua loja na Modify.</p>
    <div style="background:#e5e7eb;padding:15px;border-radius:6px;margin:16px 0;">
      <p style="margin:8px 0;"><strong>Pedido:</strong> #${esc(data.numero_pedido)}</p>
      <p style="margin:8px 0;">NF-e: Anexada</p>
      <p style="margin:8px 0;">Etiqueta: ${esc(data.status_etiqueta)}</p>
      <p style="margin:8px 0;">Postagem: Pendente</p>
    </div>
    <div style="text-align: center;">
      <a href="${esc(data.orderUrl)}" style="display:inline-block;background:#7EBFE6;color:white !important;padding:12px 24px;text-decoration:none;border-radius:6px;margin:16px 0;font-weight:600;">Ir para o pedido</a>
    </div>
    <p>Equipe Modify</p>
  `;
}

function buildS10Html(data: { nome_seller: string; numero_pedido: string; orderUrl: string }) {
  return `
    <h2>${esc(data.nome_seller)},</h2>
    <p>O pedido #${esc(data.numero_pedido)} está próximo de ultrapassar o prazo recomendado de 48 horas para postagem.</p>
    <p>Pedimos que você priorize o envio deste pedido o mais rápido possível. Atrasos afetam diretamente a experiência do cliente e podem resultar em avaliações negativas para sua loja.</p>
    <div style="text-align: center;">
      <a href="${esc(data.orderUrl)}" style="display:inline-block;background:#7EBFE6;color:white !important;padding:12px 24px;text-decoration:none;border-radius:6px;margin:16px 0;font-weight:600;">Resolver agora</a>
    </div>
    <p>Se você está enfrentando alguma dificuldade com este pedido, entre em contato conosco para que possamos ajudar.</p>
    <p>Equipe Modify</p>
  `;
}

const LAYOUT = (title: string, header: string, content: string) =>
  `<!DOCTYPE html><html lang="pt-BR"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1.0"><title>${esc(title)}</title><style>body{font-family:Arial,sans-serif;line-height:1.6;color:#333;margin:0}.container{max-width:600px;margin:0 auto;padding:20px}.header{background:#FAFAFA;padding:24px 20px;text-align:center;border-radius:8px 8px 0 0}.content{padding:30px;background:#f9f9f9;border:1px solid #eee;border-top:4px solid #e6a57e}.footer{text-align:center;padding:20px;color:#666;font-size:14px}</style></head><body><div class="container"><div class="header"><p>${esc(header)}</p></div><div class="content">${content}</div><div class="footer"><p>© 2024 Modify.</p></div></div></body></html>`;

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
    const orderUrlBase = `${APP_URL.replace(/\/$/, '')}/seller/orders`;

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
        const html = LAYOUT(
          `Próximo passo do pedido #${order.order_number}`,
          'Gerar etiqueta de envio',
          buildS8Html({ nome_seller, numero_pedido: order.order_number, orderUrl })
        );
        const text = `Olá, ${nome_seller}!\n\nO pedido #${order.order_number} foi confirmado há 12 horas. Próximo passo: gerar a etiqueta de envio.\n\n${orderUrl}\n\nEquipe Modify`;
        const { error: e } = await supabase.functions.invoke('send-email', {
          body: {
            to: user.email,
            subject: `Próximo passo do pedido #${order.order_number}: gerar etiqueta de envio`,
            html,
            text,
          },
        });
        if (!e) s8Sent++;
      }

      if (!hasLabel.has(order.id)) {
        if (updatedAt <= t30max && updatedAt > t30min) {
          const status_etiqueta = hasLabel.has(order.id) ? 'Gerada' : 'Pendente';
          const html = LAYOUT(
            `Pedido #${order.order_number} — prazo de envio`,
            'Prazo de envio se aproximando',
            buildS9Html({ nome_seller, numero_pedido: order.order_number, status_etiqueta, orderUrl })
          );
          const text = `Olá, ${nome_seller}. O pedido #${order.order_number} ainda não foi postado. Ir para o pedido: ${orderUrl}\n\nEquipe Modify`;
          const { error: e } = await supabase.functions.invoke('send-email', {
            body: {
              to: user.email,
              subject: `Pedido #${order.order_number} — o prazo de envio está se aproximando`,
              html,
              text,
            },
          });
          if (!e) s9Sent++;
        }
        if (updatedAt <= t44max && updatedAt > t44min) {
          const html = LAYOUT(
            `Urgente: pedido #${order.order_number}`,
            'Prazo de envio expirando',
            buildS10Html({ nome_seller, numero_pedido: order.order_number, orderUrl })
          );
          const text = `${nome_seller}, o pedido #${order.order_number} precisa ser postado nas próximas horas. Resolver: ${orderUrl}\n\nEquipe Modify`;
          const { error: e } = await supabase.functions.invoke('send-email', {
            body: {
              to: user.email,
              subject: `Urgente: pedido #${order.order_number} precisa ser postado nas próximas horas`,
              html,
              text,
            },
          });
          if (!e) s10Sent++;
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
