/**
 * Edge Function: notify-first-product (S5)
 * Chamada quando um produto é criado ou atualizado para status ACTIVE.
 * Se for o primeiro produto ACTIVE do seller, envia e-mail S5 (parabéns) e registra em seller_email_events.
 * Disparar apenas uma vez por seller.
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

function buildS5Html(data: { nome_seller: string; addProductUrl: string }) {
  return `
    <h2>Olá, ${esc(data.nome_seller)}!</h2>
    <p>Seu primeiro produto já está publicado e visível para compradores na Modify. Esse é um grande passo!</p>
    <p><strong>Dicas para aumentar suas chances de venda:</strong></p>
    <ul>
      <li><strong>Fotos de qualidade:</strong> use fundo neutro, boa iluminação e mostre detalhes da peça. Pelo menos 3 fotos por produto fazem diferença.</li>
      <li><strong>Descrições completas:</strong> inclua material, medidas, instruções de cuidado e o que torna a peça especial.</li>
      <li><strong>Mais variedade:</strong> lojas com 5 ou mais produtos têm muito mais visibilidade. Quanto mais produtos, mais oportunidades de venda.</li>
    </ul>
    <div style="text-align: center;">
      <a href="${esc(data.addProductUrl)}" style="display:inline-block;background:#7EBFE6;color:white !important;padding:12px 24px;text-decoration:none;border-radius:6px;margin:16px 0;font-weight:600;">Cadastrar mais produtos</a>
    </div>
    <p>Continue assim. Estamos torcendo pelo sucesso da sua marca.</p>
    <p>Equipe Modify</p>
  `;
}

const LAYOUT = (title: string, header: string, subtitle: string, content: string) =>
  `<!DOCTYPE html><html lang="pt-BR"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1.0"><title>${esc(title)}</title><style>body{font-family:Arial,sans-serif;line-height:1.6;color:#333;margin:0}.container{max-width:600px;margin:0 auto;padding:20px}.header{background:#FAFAFA;padding:24px 20px;text-align:center;border-radius:8px 8px 0 0}.content{padding:30px;background:#f9f9f9;border:1px solid #eee;border-top:4px solid #e6a57e}.footer{text-align:center;padding:20px;color:#666;font-size:14px}</style></head><body><div class="container"><div class="header"><p>${esc(header)}</p><p style="margin:4px 0 0 0;font-size:14px;color:#404040">${esc(subtitle)}</p></div><div class="content">${content}</div><div class="footer"><p>© 2024 Modify. Todos os direitos reservados.</p><p>Este é um email automático, não responda.</p></div></div></body></html>`;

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

    const html = LAYOUT(
      'Sua loja na Modify está no ar',
      'Sua loja está no ar!',
      'Primeiro produto publicado',
      buildS5Html({ nome_seller, addProductUrl })
    );
    const text = `Olá, ${nome_seller}!\n\nSeu primeiro produto já está publicado na Modify. Dicas: fotos de qualidade, descrições completas, mais variedade (5+ produtos).\n\nCadastrar mais: ${addProductUrl}\n\nEquipe Modify`;

    const { error: emailError } = await supabase.functions.invoke('send-email', {
      body: {
        to: user.email,
        subject: `Sua loja na Modify está no ar, ${nome_seller}!`,
        html,
        text,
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
