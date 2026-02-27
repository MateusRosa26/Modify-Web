/**
 * Edge Function: notify-order-cancellation (S13 + B9)
 * Dispara quando o pedido é cancelado ou entra em devolução (status do pedido).
 * Envia S13 ao seller e B9 ao buyer.
 * Chamada por webhook/trigger ao atualizar orders (status CANCELLED ou REFUNDED / payment_status REFUNDED|PARTIALLY_REFUNDED).
 * Motivo: campo ainda não existe na plataforma — usar texto genérico (ver docs/MENSAGERIA_ONDA2_SPEC.md).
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

function buildS13Html(data: { nome_seller: string; numero_pedido: string; tipo_evento: string; motivo: string; orderUrl: string }) {
  const motivoBlock = data.motivo ? `<p style="margin:8px 0;"><strong>Motivo:</strong> ${esc(data.motivo)}</p>` : '';
  return `
    <h2>Olá, ${esc(data.nome_seller)}.</h2>
    <p>Informamos que o pedido #${esc(data.numero_pedido)} teve uma atualização:</p>
    <div style="background:#e5e7eb;padding:15px;border-radius:6px;margin:16px 0;">
      <p style="margin:8px 0;"><strong>Status:</strong> ${esc(data.tipo_evento)}</p>
      ${motivoBlock}
    </div>
    <p>Você pode consultar todos os detalhes e acompanhar o processo pelo seu painel.</p>
    <div style="text-align: center;">
      <a href="${esc(data.orderUrl)}" style="display:inline-block;background:#7EBFE6;color:white !important;padding:12px 24px;text-decoration:none;border-radius:6px;margin:16px 0;font-weight:600;">Ver detalhes do pedido</a>
    </div>
    <p>Se tiver dúvidas sobre o processo, entre em contato conosco.</p>
    <p>Equipe Modify</p>
  `;
}

function buildB9Html(data: { nome_cliente: string; numero_pedido: string; tipo_evento: string; trackUrl: string }) {
  return `
    <h2>Olá, ${esc(data.nome_cliente)}.</h2>
    <p>Temos uma atualização sobre o seu pedido #${esc(data.numero_pedido)}:</p>
    <div style="background:#e5e7eb;padding:15px;border-radius:6px;margin:16px 0;">
      <p style="margin:8px 0;"><strong>Status:</strong> ${esc(data.tipo_evento)}</p>
    </div>
    <p>O reembolso será processado conforme a política da forma de pagamento utilizada. O prazo pode variar de acordo com a sua instituição financeira.</p>
    <p>Você pode acompanhar todos os detalhes pela sua área de pedidos:</p>
    <div style="text-align: center;">
      <a href="${esc(data.trackUrl)}" style="display:inline-block;background:#7EBFE6;color:white !important;padding:12px 24px;text-decoration:none;border-radius:6px;margin:16px 0;font-weight:600;">Acompanhar meu pedido</a>
    </div>
    <p>Se precisar de qualquer ajuda, estamos à disposição.</p>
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

    const tipo_evento_seller = isCancelled ? 'Cancelado' : 'Devolução solicitada';
    const tipo_evento_buyer = isCancelled ? 'Cancelado' : 'Devolução em andamento';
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
        const orderUrl = `${APP_URL.replace(/\/$/, '')}/seller/orders?orderId=${order.id}`;
        const html = LAYOUT(
          `Atualização sobre o pedido #${order.order_number}`,
          'Atualização do pedido',
          buildS13Html({ nome_seller, numero_pedido: order.order_number, tipo_evento: tipo_evento_seller, motivo, orderUrl })
        );
        const text = `Olá, ${nome_seller}. O pedido #${order.order_number} teve uma atualização: ${tipo_evento_seller}. Ver detalhes: ${orderUrl}\n\nEquipe Modify`;
        await supabase.functions.invoke('send-email', {
          body: {
            to: sellerUser.email,
            subject: `Atualização sobre o pedido #${order.order_number}`,
            html,
            text,
          },
        });
      }
    }

    const { data: { user: buyer } } = await supabase.auth.admin.getUserById(order.user_id);
    if (buyer?.email) {
      const nome_cliente = buyer.user_metadata?.name || buyer.email?.split('@')[0] || 'Cliente';
      const trackUrl = `${APP_URL.replace(/\/$/, '')}/user/orders/${order.id}`;
      const html = LAYOUT(
        `Atualização sobre seu pedido #${order.order_number}`,
        'Atualização do pedido',
        buildB9Html({ nome_cliente, numero_pedido: order.order_number, tipo_evento: tipo_evento_buyer, trackUrl })
      );
      const text = `Olá, ${nome_cliente}. Atualização sobre o pedido #${order.order_number}: ${tipo_evento_buyer}. Acompanhar: ${trackUrl}\n\nEquipe Modify`;
      await supabase.functions.invoke('send-email', {
        body: {
          to: buyer.email,
          subject: `Atualização sobre seu pedido #${order.order_number}`,
          html,
          text,
        },
      });
    }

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
