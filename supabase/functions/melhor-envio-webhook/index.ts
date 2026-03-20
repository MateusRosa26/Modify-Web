/**
 * Edge Function: melhor-envio-webhook
 * Recebe webhooks do Melhor Envio (eventos de etiqueta).
 * Eventos usados: order.posted (B6 - pedido enviado) e order.delivered (B8 - pedido entregue).
 * Configurar no painel do Melhor Envio a URL: https://<project>.supabase.co/functions/v1/melhor-envio-webhook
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

/** Monta email B6 (pedido enviado + rastreio) */
function buildB6Email(data: {
  nome_cliente: string;
  numero_pedido: string;
  nome_marca: string;
  transportadora: string;
  codigo_rastreio: string;
  previsao_entrega: string;
  trackUrl: string;
}) {
  const esc = (s: string) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  const contentHtml = `
    <h2>Olá, ${esc(data.nome_cliente)}!</h2>
    <p>Seu pedido da ${esc(data.nome_marca)} acabou de ser enviado e já está a caminho.</p>
    <div style="background:#e5e7eb;padding:15px;border-radius:6px;margin:16px 0;">
      <p style="margin:8px 0;"><strong>Pedido:</strong> #${esc(data.numero_pedido)}</p>
      <p style="margin:8px 0;"><strong>Transportadora:</strong> ${esc(data.transportadora)}</p>
      <p style="margin:8px 0;"><strong>Código de rastreio:</strong> ${esc(data.codigo_rastreio)}</p>
      <p style="margin:8px 0;"><strong>Previsão de entrega:</strong> ${esc(data.previsao_entrega)}</p>
    </div>
    <div style="text-align: center;">
      <a href="${esc(data.trackUrl)}" style="display:inline-block;background:#7EBFE6;color:white !important;padding:12px 24px;text-decoration:none;border-radius:6px;margin:16px 0;font-weight:600;">Rastrear meu pedido</a>
    </div>
    <p>Quando seu pedido chegar, adoraríamos saber o que achou.</p>
  `;
  const html = `<!DOCTYPE html><html lang="pt-BR"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1.0"><title>Pedido enviado</title><style>body{font-family:Arial,sans-serif;line-height:1.6;color:#333;margin:0}.container{max-width:600px;margin:0 auto;padding:20px}.header{background:#FAFAFA;padding:24px 20px;text-align:center;border-radius:8px 8px 0 0}.content{padding:30px;background:#f9f9f9;border:1px solid #eee;border-top:4px solid #e6a57e}.footer{text-align:center;padding:20px;color:#666;font-size:14px}</style></head><body><div class="container"><div class="header"><p>Pedido enviado!</p></div><div class="content">${contentHtml}</div><div class="footer"><p>© 2024 Modify.</p></div></div></body></html>`;
  const text = `Olá, ${data.nome_cliente}!\n\nSeu pedido da ${data.nome_marca} foi enviado.\n\nPedido: #${data.numero_pedido}\nTransportadora: ${data.transportadora}\nRastreio: ${data.codigo_rastreio}\nPrevisão: ${data.previsao_entrega}\n\nRastrear: ${data.trackUrl}\n\nEquipe Modify`;
  return { subject: `Seu pedido #${data.numero_pedido} foi enviado!`, html, text };
}

/** Monta email B8 (pedido entregue + avaliar) */
function buildB8Email(data: { nome_cliente: string; numero_pedido: string; nome_marca: string; reviewUrl: string }) {
  const esc = (s: string) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  const contentHtml = `
    <h2>Olá, ${esc(data.nome_cliente)}!</h2>
    <p>Seu pedido #${esc(data.numero_pedido)} da ${esc(data.nome_marca)} foi entregue com sucesso.</p>
    <p>Esperamos que você tenha gostado! Sua opinião é muito importante.</p>
    <div style="text-align: center;">
      <a href="${esc(data.reviewUrl)}" style="display:inline-block;background:#7EBFE6;color:white !important;padding:12px 24px;text-decoration:none;border-radius:6px;margin:16px 0;font-weight:600;">Avaliar minha compra</a>
    </div>
    <p>Obrigado por fazer parte da Modify.</p>
  `;
  const html = `<!DOCTYPE html><html lang="pt-BR"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1.0"><title>Pedido entregue</title><style>body{font-family:Arial,sans-serif;line-height:1.6;color:#333;margin:0}.container{max-width:600px;margin:0 auto;padding:20px}.header{background:#FAFAFA;padding:24px 20px;text-align:center;border-radius:8px 8px 0 0}.content{padding:30px;background:#f9f9f9;border:1px solid #eee;border-top:4px solid #e6a57e}.footer{text-align:center;padding:20px;color:#666;font-size:14px}</style></head><body><div class="container"><div class="header"><p>Pedido entregue!</p></div><div class="content">${contentHtml}</div><div class="footer"><p>© 2024 Modify.</p></div></div></body></html>`;
  const text = `Olá, ${data.nome_cliente}!\n\nSeu pedido #${data.numero_pedido} da ${data.nome_marca} foi entregue.\n\nAvaliar: ${data.reviewUrl}\n\nEquipe Modify`;
  return { subject: `Seu pedido chegou! Como foi sua experiência, ${data.nome_cliente}?`, html, text };
}

/** S11: Envio confirmado (seller). Previsão: usar dado do webhook; se não vier, ver nota em docs/MENSAGERIA_ONDA2_SPEC.md */
function buildS11Email(data: { nome_seller: string; numero_pedido: string; codigo_rastreio: string; previsao_entrega: string; orderUrl: string }) {
  const esc = (s: string) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  const contentHtml = `
    <h2>Olá, ${esc(data.nome_seller)}!</h2>
    <p>O envio do pedido #${esc(data.numero_pedido)} foi confirmado com sucesso. O produto já está a caminho do cliente.</p>
    <div style="background:#e5e7eb;padding:15px;border-radius:6px;margin:16px 0;">
      <p style="margin:8px 0;"><strong>Pedido:</strong> #${esc(data.numero_pedido)}</p>
      <p style="margin:8px 0;"><strong>Código de rastreio:</strong> ${esc(data.codigo_rastreio)}</p>
      <p style="margin:8px 0;"><strong>Previsão de entrega:</strong> ${esc(data.previsao_entrega)}</p>
    </div>
    <p>Você será notificado quando o pedido for entregue.</p>
    <div style="text-align: center;">
      <a href="${esc(data.orderUrl)}" style="display:inline-block;background:#7EBFE6;color:white !important;padding:12px 24px;text-decoration:none;border-radius:6px;margin:16px 0;font-weight:600;">Ver detalhes do pedido</a>
    </div>
    <p>Equipe Modify</p>
  `;
  const html = `<!DOCTYPE html><html lang="pt-BR"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1.0"><title>Envio confirmado</title><style>body{font-family:Arial,sans-serif;line-height:1.6;color:#333;margin:0}.container{max-width:600px;margin:0 auto;padding:20px}.header{background:#FAFAFA;padding:24px 20px;text-align:center;border-radius:8px 8px 0 0}.content{padding:30px;background:#f9f9f9;border:1px solid #eee;border-top:4px solid #e6a57e}.footer{text-align:center;padding:20px;color:#666;font-size:14px}</style></head><body><div class="container"><div class="header"><p>Envio confirmado!</p></div><div class="content">${contentHtml}</div><div class="footer"><p>© 2024 Modify.</p></div></div></body></html>`;
  const text = `Olá, ${data.nome_seller}!\n\nO envio do pedido #${data.numero_pedido} foi confirmado. Rastreio: ${data.codigo_rastreio}. Previsão: ${data.previsao_entrega}.\n\n${data.orderUrl}\n\nEquipe Modify`;
  return { subject: `Envio confirmado! Pedido #${data.numero_pedido} está a caminho`, html, text };
}

/** S12: Pedido entregue (seller). data_entrega: do webhook quando existir; senão data do processamento (ver spec). */
function buildS12Email(data: { nome_seller: string; numero_pedido: string; nome_cliente: string; data_entrega: string; salesUrl: string }) {
  const esc = (s: string) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  const contentHtml = `
    <h2>Olá, ${esc(data.nome_seller)}!</h2>
    <p>O pedido #${esc(data.numero_pedido)} foi entregue com sucesso ao cliente. Mais uma venda concluída na Modify!</p>
    <div style="background:#e5e7eb;padding:15px;border-radius:6px;margin:16px 0;">
      <p style="margin:8px 0;"><strong>Pedido:</strong> #${esc(data.numero_pedido)}</p>
      <p style="margin:8px 0;"><strong>Cliente:</strong> ${esc(data.nome_cliente)}</p>
      <p style="margin:8px 0;"><strong>Entregue em:</strong> ${esc(data.data_entrega)}</p>
    </div>
    <p>O cliente receberá um convite para avaliar a compra. Boas avaliações ajudam sua loja a se destacar na plataforma.</p>
    <div style="text-align: center;">
      <a href="${esc(data.salesUrl)}" style="display:inline-block;background:#7EBFE6;color:white !important;padding:12px 24px;text-decoration:none;border-radius:6px;margin:16px 0;font-weight:600;">Ver minhas vendas</a>
    </div>
    <p>Equipe Modify</p>
  `;
  const html = `<!DOCTYPE html><html lang="pt-BR"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1.0"><title>Pedido entregue</title><style>body{font-family:Arial,sans-serif;line-height:1.6;color:#333;margin:0}.container{max-width:600px;margin:0 auto;padding:20px}.header{background:#FAFAFA;padding:24px 20px;text-align:center;border-radius:8px 8px 0 0}.content{padding:30px;background:#f9f9f9;border:1px solid #eee;border-top:4px solid #e6a57e}.footer{text-align:center;padding:20px;color:#666;font-size:14px}</style></head><body><div class="container"><div class="header"><p>Pedido entregue ao cliente!</p></div><div class="content">${contentHtml}</div><div class="footer"><p>© 2024 Modify.</p></div></div></body></html>`;
  const text = `Olá, ${data.nome_seller}!\n\nO pedido #${data.numero_pedido} foi entregue ao cliente ${data.nome_cliente} em ${data.data_entrega}.\n\n${data.salesUrl}\n\nEquipe Modify`;
  return { subject: `Pedido #${data.numero_pedido} entregue ao cliente!`, html, text };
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
      const trackUrl = codigo_rastreio !== 'N/A' ? `https://www.melhorenvio.com.br/rastreio/${codigo_rastreio}` : `${APP_URL}/user/orders`;
      const transportadora = (shipmentRow?.me_service_name || carrier) || 'Transportadora';
      const b6 = buildB6Email({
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
          const orderUrl = `${APP_URL.replace(/\/$/, '')}/seller/orders?orderId=${order.id}`;
          const previsao = estimatedDelivery || 'Consulte o rastreio';
          const s11 = buildS11Email({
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

      const reviewUrl = `${APP_URL}/user/orders/${order.id}`;
      const b8 = buildB8Email({ nome_cliente, numero_pedido: order.order_number, nome_marca, reviewUrl });
      const { error: sendErr } = await supabase.functions.invoke('send-email', {
        body: { to: buyer.email, subject: b8.subject, html: b8.html, text: b8.text },
      });
      if (sendErr) console.error('[melhor-envio-webhook] B8 send error:', sendErr);

      if (seller?.user_id) {
        const { data: { user: sellerUser } } = await supabase.auth.admin.getUserById(seller.user_id);
        if (sellerUser?.email) {
          const nome_seller = sellerUser.user_metadata?.name || sellerUser.email?.split('@')[0] || 'Vendedor';
          const salesUrl = `${APP_URL.replace(/\/$/, '')}/area-do-vendedor`;
          const s12 = buildS12Email({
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
