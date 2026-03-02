/**
 * Edge Function: check-review-reminder (B10)
 * Lembrete ao comprador: avaliar a compra 5 dias após a entrega.
 * Critério: orders.status = DELIVERED, updated_at há 5 dias (proxy da data de entrega), sem avaliação em product_reviews.
 * Chamar por cron (ex.: 1x/dia). Envio único por pedido (janela de 24h para evitar duplicata).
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

function buildB10Html(data: { nome_cliente: string; numero_pedido: string; nome_marca: string; reviewUrl: string }) {
  return `
    <h2>Olá, ${esc(data.nome_cliente)}!</h2>
    <p>Seu pedido #${esc(data.numero_pedido)} foi entregue há alguns dias. Gostaríamos de saber o que achou!</p>
    <p>Sua avaliação ajuda outros clientes a descobrirem peças incríveis e ajuda a ${esc(data.nome_marca)} a continuar evoluindo.</p>
    <p>Leva menos de um minuto:</p>
    <div style="text-align: center;">
      <a href="${esc(data.reviewUrl)}" style="display:inline-block;background:#7EBFE6;color:white !important;padding:12px 24px;text-decoration:none;border-radius:6px;margin:16px 0;font-weight:600;">Avaliar minha compra</a>
    </div>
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
      const reviewUrl = `${APP_URL.replace(/\/$/, '')}/user/orders/${order.id}`;

      const html = LAYOUT(
        `Como foi sua experiência com a ${nome_marca}?`,
        'Avalie sua compra',
        buildB10Html({ nome_cliente, numero_pedido: order.order_number, nome_marca, reviewUrl })
      );
      const text = `Olá, ${nome_cliente}! Seu pedido #${order.order_number} foi entregue há alguns dias. Avalie: ${reviewUrl}\n\nEquipe Modify`;
      const { error: sendErr } = await supabase.functions.invoke('send-email', {
        body: {
          to: buyer.email,
          subject: `${nome_cliente}, como foi sua experiência com a ${nome_marca}?`,
          html,
          text,
        },
      });
      if (!sendErr) sent++;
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
