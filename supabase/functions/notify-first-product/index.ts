/**
 * Edge Function: notify-first-product (S5)
 * Chamada quando um produto é criado ou atualizado para status ACTIVE.
 * Se for o primeiro produto ACTIVE do seller, envia e-mail S5 (parabéns) e registra em seller_email_events.
 * Disparar apenas uma vez por seller.
 */

import 'jsr:@supabase/functions-js/edge-runtime.d.ts';
import { sellerFirstProductTemplate } from '../_shared/email/templates/seller-first-product.ts';
import { APP_URL } from '../_shared/email/layout.ts';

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
    const seller_id = body.seller_id ?? body.sellerId;

    if (!seller_id) {
      return new Response(
        JSON.stringify({ success: false, error: 'seller_id é obrigatório' }),
        { status: 400, headers: getCorsHeaders() }
      );
    }

    const { createClient } = await import('jsr:@supabase/supabase-js@2');
    const supabase = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY);

    const { count, error: countError } = await supabase
      .from('products')
      .select('id', { count: 'exact', head: true })
      .eq('seller_id', seller_id)
      .eq('status', 'ACTIVE');

    if (countError || count !== 1) {
      return new Response(
        JSON.stringify({ success: true, sent: false, reason: countError ? 'erro' : 'não é o primeiro produto ACTIVE' }),
        { status: 200, headers: getCorsHeaders() }
      );
    }

    const { data: existing } = await supabase
      .from('seller_email_events')
      .select('seller_id')
      .eq('seller_id', seller_id)
      .eq('event_type', 's5')
      .maybeSingle();

    if (existing) {
      return new Response(
        JSON.stringify({ success: true, sent: false, reason: 'S5 já enviado' }),
        { status: 200, headers: getCorsHeaders() }
      );
    }

    const { data: seller, error: sellerError } = await supabase
      .from('seller_profiles')
      .select('user_id')
      .eq('id', seller_id)
      .maybeSingle();

    if (sellerError || !seller) {
      return new Response(
        JSON.stringify({ success: false, error: 'Seller não encontrado' }),
        { status: 404, headers: getCorsHeaders() }
      );
    }

    const { data: { user } } = await supabase.auth.admin.getUserById((seller as { user_id: string }).user_id);
    if (!user?.email) {
      return new Response(
        JSON.stringify({ success: false, error: 'Email do seller não encontrado' }),
        { status: 404, headers: getCorsHeaders() }
      );
    }

    const nome_seller = user.user_metadata?.name || user.email?.split('@')[0] || 'Vendedor';
    const addProductUrl = `${APP_URL.replace(/\/$/, '')}/seller/products/new`;

    const email = sellerFirstProductTemplate({ nome_seller, addProductUrl });

    const { error: emailError } = await supabase.functions.invoke('send-email', {
      body: {
        to: user.email,
        subject: email.subject,
        html: email.html,
        text: email.text,
      },
    });

    if (emailError) {
      console.error('[notify-first-product] send-email:', emailError);
      return new Response(
        JSON.stringify({ success: false, error: 'Erro ao enviar email' }),
        { status: 500, headers: getCorsHeaders() }
      );
    }

    await supabase.from('seller_email_events').insert({
      seller_id,
      event_type: 's5',
      sent_at: new Date().toISOString(),
    });

    return new Response(
      JSON.stringify({ success: true, sent: true }),
      { status: 200, headers: getCorsHeaders() }
    );
  } catch (e) {
    console.error('[notify-first-product]', e);
    return new Response(JSON.stringify({ success: false, error: String(e) }), {
      status: 500,
      headers: getCorsHeaders(),
    });
  }
});
