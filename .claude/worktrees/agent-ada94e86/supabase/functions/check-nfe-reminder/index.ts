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
  const year = new Date().getFullYear();
  const preheaderPadding = Array(100).fill('&#847;&zwnj;&nbsp;').join('');
  const preheader = `Pedido #${esc(numero_pedido)} aguardando NF-e`;

  const html = `<!DOCTYPE html>
<html lang="pt-BR" xmlns:v="urn:schemas-microsoft-com:vml" xmlns:o="urn:schemas-microsoft-com:office:office">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <meta name="color-scheme" content="light only">
  <title>Anexe a NF-e — Modify</title>
  <!--[if mso]><style>*{font-family:Arial,sans-serif!important}</style><![endif]-->
</head>
<body bgcolor="#f5f5f5" style="margin:0;padding:0;color-scheme:light only;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Arial,sans-serif;">
  <div style="display:none;font-size:1px;line-height:1px;max-height:0px;max-width:0px;opacity:0;overflow:hidden;mso-hide:all;">${preheader}</div>
  <div style="display:none;max-height:0;overflow:hidden;mso-hide:all;">${preheaderPadding}</div>
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" bgcolor="#f5f5f5">
    <tr><td align="center" style="padding:24px 8px;">
      <table role="presentation" width="600" cellpadding="0" cellspacing="0" border="0" style="max-width:600px;width:100%;background:#ffffff;border-radius:12px;overflow:hidden;">
        <tr><td style="height:3px;background:linear-gradient(90deg,#e6a57e,#d4956e);font-size:0;line-height:0;" height="3">&nbsp;</td></tr>
        <tr><td style="padding:16px 24px;border-bottom:1px solid #f0f0f0;">
          <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">
            <tr>
              <td width="32" style="width:32px;"><div style="width:32px;height:32px;background:#e6a57e;border-radius:8px;text-align:center;line-height:32px;font-size:14px;font-weight:700;color:#ffffff;">M</div></td>
              <td width="10" style="width:10px;"></td>
              <td style="font-size:14px;font-weight:700;letter-spacing:1.5px;color:#1a1a1a;">MODIFY</td>
              <td align="right"><span style="font-size:9px;color:#737373;background:#f5f5f5;padding:3px 8px;border-radius:4px;">Vendas</span></td>
            </tr>
          </table>
        </td></tr>
        <tr><td style="padding:28px 24px;">
          <p style="font-size:20px;font-weight:700;color:#1a1a1a;margin:0 0 6px;">Anexe a NF-e</p>
          <p style="font-size:13px;color:#666;margin:0 0 20px;">Olá, ${esc(nome_seller)}! O pedido #${esc(numero_pedido)} foi aprovado há 2 horas e ainda está aguardando a Nota Fiscal.</p>
          <p style="font-size:13px;color:#666;margin:0 0 20px;">Assim que você anexar a NF-e, o botão para gerar a etiqueta de envio será liberado e você poderá dar andamento ao pedido.</p>
          <div style="text-align:center;margin:24px 0;">
            <table role="presentation" cellpadding="0" cellspacing="0" border="0" style="margin:0 auto;">
              <tr>
                <td align="center" bgcolor="#1a1a1a" style="border-radius:8px;padding:12px 32px;text-align:center;mso-padding-alt:12px 32px;">
                  <a href="${esc(orderUrl)}" style="color:#ffffff;font-size:13px;font-weight:600;text-decoration:none;display:inline-block;text-align:center;line-height:100%;">Anexar NF-e</a>
                </td>
              </tr>
            </table>
          </div>
          <p style="font-size:12px;color:#737373;line-height:1.6;margin:16px 0 0;">Uma entrega rápida faz toda a diferença na experiência do cliente e nas suas avaliações.</p>
          <div style="border-top:1px solid #f0f0f0;padding-top:16px;margin-top:24px;">
            <p style="font-size:13px;color:#a3a3a3;margin:0;">Equipe Modify</p>
          </div>
        </td></tr>
        <tr><td style="padding:16px 24px;background:#fafafa;border-top:1px solid #f0f0f0;border-radius:0 0 12px 12px;text-align:center;">
          <a href="${APP_URL}/vendedor" style="color:#737373;font-size:11px;text-decoration:none;">Minha loja</a>
          <span style="color:#d4d4d4;margin:0 6px;font-size:11px;">·</span>
          <a href="${APP_URL}/vendedor/suporte" style="color:#737373;font-size:11px;text-decoration:none;">Suporte</a>
          <span style="color:#d4d4d4;margin:0 6px;font-size:11px;">·</span>
          <a href="${APP_URL}" style="color:#737373;font-size:11px;text-decoration:none;">modifybr.com.br</a>
          <p style="font-size:10px;color:#a3a3a3;margin-top:8px;margin-bottom:0;">Este é um email automático — não responda diretamente.</p>
          <p style="font-size:10px;color:#a3a3a3;margin-top:4px;margin-bottom:0;">© ${year} Modify</p>
        </td></tr>
      </table>
    </td></tr>
  </table>
</body>
</html>`;

  const text = `Olá, ${nome_seller}!\n\nO pedido #${numero_pedido} foi aprovado há 2 horas e ainda está aguardando a Nota Fiscal.\n\nAnexar NF-e: ${orderUrl}\n\n---\nEquipe Modify — modifybr.com.br`;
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
