/**
 * Edge Function: check-seller-activation-reminder (S4)
 * Nudge de ativação: seller verificou e-mail há 3 dias e não cadastrou nenhum produto.
 * Envio: apenas 1 vez na vida por seller.
 * Chamar por cron 1x/dia (ex.: 10h).
 * Requer: coluna users.email_verified_at e tabela seller_email_events (migração Onda 3).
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

function buildS4Html(data: { nome_seller: string; addProductUrl: string }) {
  return `
    <h2>Olá, ${esc(data.nome_seller)}!</h2>
    <p>Vimos que você criou sua conta na Modify, mas ainda não cadastrou seu primeiro produto. Sabemos que dar o primeiro passo pode parecer trabalhoso, mas é mais simples do que parece.</p>
    <p>Para começar a vender, você só precisa:</p>
    <ol>
      <li>Cadastrar pelo menos um produto com fotos e descrição</li>
      <li>Configurar seu método de envio</li>
      <li>Pronto — sua loja já estará visível para compradores</li>
    </ol>
    <p>O primeiro produto costuma levar menos de 10 minutos para cadastrar. E se precisar de ajuda, nosso guia de onboarding cobre tudo passo a passo.</p>
    <div style="text-align: center;">
      <a href="${esc(data.addProductUrl)}" style="display:inline-block;background:#7EBFE6;color:white !important;padding:12px 24px;text-decoration:none;border-radius:6px;margin:16px 0;font-weight:600;">Cadastrar meu primeiro produto</a>
    </div>
    <p>Estamos aqui para ajudar no que precisar.</p>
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
    const { createClient } = await import('jsr:@supabase/supabase-js@2');
    const supabase = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY);

    // Janela: verificou entre 3 e 4 dias atrás (evita reenvio no mesmo dia)
    const { data: users, error: usersError } = await supabase
      .from('users')
      .select('id')
      .eq('is_email_verified', true)
      .not('email_verified_at', 'is', null)
      .gte('email_verified_at', new Date(Date.now() - 4 * 24 * 60 * 60 * 1000).toISOString())
      .lt('email_verified_at', new Date(Date.now() - 3 * 24 * 60 * 60 * 1000).toISOString());

    if (usersError) {
      console.error('[check-seller-activation-reminder] users query:', usersError);
      return new Response(
        JSON.stringify({ success: false, error: usersError.message }),
        { status: 500, headers: getCorsHeaders() }
      );
    }

    if (!users?.length) {
      return new Response(JSON.stringify({ success: true, sent: 0 }), {
        status: 200,
        headers: getCorsHeaders(),
      });
    }

    const addProductUrl = `${APP_URL.replace(/\/$/, '')}/seller/products/new`;
    let sent = 0;

    for (const u of users) {
      const userId = (u as { id: string }).id;

      const { data: seller, error: sellerError } = await supabase
        .from('seller_profiles')
        .select('id')
        .eq('user_id', userId)
        .maybeSingle();

      if (sellerError || !seller) continue;

      const sellerId = (seller as { id: string }).id;

      const { count, error: countError } = await supabase
        .from('products')
        .select('id', { count: 'exact', head: true })
        .eq('seller_id', sellerId)
        .eq('status', 'ACTIVE');

      if (countError || (count ?? 0) > 0) continue;

      const { data: existing } = await supabase
        .from('seller_email_events')
        .select('seller_id')
        .eq('seller_id', sellerId)
        .eq('event_type', 's4')
        .maybeSingle();

      if (existing) continue;

      const { data: { user } } = await supabase.auth.admin.getUserById(userId);
      if (!user?.email) continue;

      const nome_seller = user.user_metadata?.name || user.email?.split('@')[0] || 'Vendedor';
      const html = LAYOUT(
        'Sua loja na Modify está quase pronta',
        'Sua loja está quase pronta',
        `${nome_seller}, falta pouco!`,
        buildS4Html({ nome_seller, addProductUrl })
      );
      const text = `Olá, ${nome_seller}!\n\nVimos que você criou sua conta na Modify, mas ainda não cadastrou seu primeiro produto. Para começar: 1) Cadastrar produto 2) Configurar envio 3) Pronto.\n\nCadastrar: ${addProductUrl}\n\nEquipe Modify`;

      const { error: emailError } = await supabase.functions.invoke('send-email', {
        body: {
          to: user.email,
          subject: `${nome_seller}, sua loja na Modify está quase pronta`,
          html,
          text,
        },
      });

      if (emailError) {
        console.error('[check-seller-activation-reminder] send-email:', emailError);
        continue;
      }

      await supabase.from('seller_email_events').insert({
        seller_id: sellerId,
        event_type: 's4',
        sent_at: new Date().toISOString(),
      });
      sent++;
    }

    return new Response(JSON.stringify({ success: true, sent }), {
      status: 200,
      headers: getCorsHeaders(),
    });
  } catch (e) {
    console.error('[check-seller-activation-reminder]', e);
    return new Response(JSON.stringify({ success: false, error: String(e) }), {
      status: 500,
      headers: getCorsHeaders(),
    });
  }
});
