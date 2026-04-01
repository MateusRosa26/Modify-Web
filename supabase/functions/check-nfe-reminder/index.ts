/**
 * Edge Function: check-nfe-reminder (S7) — DESCONTINUADA
 * O lembrete de NF-e foi removido: NF-e é opcional e a etiqueta não depende mais dela.
 * Não agendar esta função (cron desativado). Mantida no código apenas por referência.
 */

import 'jsr:@supabase/functions-js/edge-runtime.d.ts';

const SUPABASE_URL = Deno.env.get('SUPABASE_URL')!;
const SUPABASE_SERVICE_ROLE_KEY = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
const APP_URL = Deno.env.get('VITE_APP_URL') || Deno.env.get('APP_URL') || 'https://www.modifybr.com.br';

function getCorsHeaders() {
  return {
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
    'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
    'Content-Type': 'application/json',
  };
}

function buildS7Email(data: { nome_seller: string; numero_pedido: string; orderUrl: string }) {
  const { nome_seller, numero_pedido, orderUrl } = data;
  const esc = (s: string) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  const contentHtml = `
    <h2>Olá, ${esc(nome_seller)}!</h2>
    <p>O pedido #${esc(numero_pedido)} foi aprovado há 2 horas e ainda está aguardando a Nota Fiscal.</p>
    <p>Assim que você anexar a NF-e, o botão para gerar a etiqueta de envio será liberado e você poderá dar andamento ao pedido.</p>
    <div style="text-align: center;">
      <a href="${esc(orderUrl)}" style="display:inline-block;background:#7EBFE6;color:white !important;padding:12px 24px;text-decoration:none;border-radius:6px;margin:16px 0;font-weight:600;">Anexar NF-e</a>
    </div>
    <p>Uma entrega rápida faz toda a diferença na experiência do cliente e nas suas avaliações.</p>
  `;
  const html = `<!DOCTYPE html>
<html lang="pt-BR">
<head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1.0"><title>Anexe a NF-e</title>
<style>body{font-family:Arial,sans-serif;line-height:1.6;color:#333;margin:0}.container{max-width:600px;margin:0 auto;padding:20px}.header{background:#FAFAFA;padding:24px 20px;text-align:center;border-radius:8px 8px 0 0}.content{padding:30px;background:#f9f9f9;border:1px solid #eee;border-top:4px solid #e6a57e}.footer{text-align:center;padding:20px;color:#666;font-size:14px}</style>
</head>
<body><div class="container"><div class="header"><p>Seu cliente está aguardando</p></div><div class="content">${contentHtml}</div><div class="footer"><p>© 2024 Modify.</p></div></div></body></html>`;
  const text = `Olá, ${nome_seller}!\n\nO pedido #${numero_pedido} foi aprovado há 2 horas e ainda está aguardando a Nota Fiscal.\n\nAnexar NF-e: ${orderUrl}\n\nEquipe Modify`;
  return {
    subject: `Seu cliente está aguardando — anexe a NF-e do pedido #${numero_pedido}`,
    html,
    text,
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
    const { createClient } = await import('jsr:@supabase/supabase-js@2');
    const supabase = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY);

    const twoHoursAgo = new Date(Date.now() - 2 * 60 * 60 * 1000).toISOString();

    const { data: orders, error: ordersError } = await supabase
      .from('orders')
      .select('id, order_number, seller_id, created_at, updated_at')
      .in('status', ['PAYMENT_CONFIRMED', 'IN_PRODUCTION', 'READY_TO_SHIP'])
      .eq('payment_status', 'PAID')
      .or(`updated_at.lte.${twoHoursAgo},created_at.lte.${twoHoursAgo}`);

    if (ordersError || !orders?.length) {
      return new Response(
        JSON.stringify({ success: true, sent: 0, message: 'Nenhum pedido elegível' }),
        { status: 200, headers: getCorsHeaders() }
      );
    }

    const { data: invoices } = await supabase
      .from('order_invoices')
      .select('order_id')
      .in('order_id', orders.map((o: any) => o.id));

    const orderIdsWithInvoice = new Set((invoices || []).map((i: any) => i.order_id));
    const eligible = orders.filter((o: any) => !orderIdsWithInvoice.has(o.id));

    let sent = 0;
    for (const order of eligible) {
      const { data: seller } = await supabase
        .from('seller_profiles')
        .select('user_id, brand_name')
        .eq('id', order.seller_id)
        .maybeSingle();
      if (!seller) continue;

      const { data: { user } } = await supabase.auth.admin.getUserById(seller.user_id);
      if (!user?.email) continue;

      const nome_seller = user.user_metadata?.name || user.email?.split('@')[0] || 'Vendedor';
      const orderUrl = `${APP_URL}/vendedor/pedidos`;
      const email = buildS7Email({
        nome_seller,
        numero_pedido: order.order_number,
        orderUrl,
      });

      const { error: sendErr } = await supabase.functions.invoke('send-email', {
        body: { to: user.email, subject: email.subject, html: email.html, text: email.text },
      });
      if (!sendErr) sent++;
    }

    return new Response(
      JSON.stringify({ success: true, sent, total_eligible: eligible.length }),
      { status: 200, headers: getCorsHeaders() }
    );
  } catch (e) {
    console.error('[check-nfe-reminder]', e);
    return new Response(
      JSON.stringify({ success: false, error: String(e) }),
      { status: 500, headers: getCorsHeaders() }
    );
  }
});
