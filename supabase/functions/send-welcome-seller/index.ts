/**
 * Edge Function: send-welcome-seller (S3)
 * Envia email de boas-vindas ao seller após verificação de email.
 * Só envia se o seller ainda não tiver cadastrado nenhum produto.
 * Chamada por: verify-email-token e verify-email-code após sucesso (quando for seller).
 */

import 'jsr:@supabase/functions-js/edge-runtime.d.ts';

const ALLOWED_ORIGINS = [
  'http://localhost:5173',
  'http://localhost:8080',
  'https://www.modifybr.com.br',
];

function getCorsHeaders(origin: string | null) {
  const ok = origin && ALLOWED_ORIGINS.some((o) => origin.startsWith(o));
  return {
    'Access-Control-Allow-Origin': ok ? origin! : '*',
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
    'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  };
}

Deno.serve(async (req: Request) => {
  const origin = req.headers.get('origin');
  if (req.method === 'OPTIONS') {
    return new Response(null, { status: 204, headers: getCorsHeaders(origin) });
  }

  if (req.method !== 'POST') {
    return new Response(JSON.stringify({ success: false, error: 'Method not allowed' }), {
      status: 405,
      headers: { ...getCorsHeaders(origin), 'Content-Type': 'application/json' },
    });
  }

  try {
    const body = await req.json().catch(() => ({}));
    const user_id = body.user_id ?? body.userId;
    if (!user_id) {
      return new Response(
        JSON.stringify({ success: false, error: 'user_id é obrigatório' }),
        { status: 400, headers: { ...getCorsHeaders(origin), 'Content-Type': 'application/json' } }
      );
    }

    const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
    const supabaseServiceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
    const { createClient } = await import('jsr:@supabase/supabase-js@2');
    const supabase = createClient(supabaseUrl, supabaseServiceKey);

    const { data: userData, error: userError } = await supabase.auth.admin.getUserById(user_id);
    if (userError || !userData?.user?.email) {
      return new Response(
        JSON.stringify({ success: false, error: 'Usuário não encontrado' }),
        { status: 404, headers: { ...getCorsHeaders(origin), 'Content-Type': 'application/json' } }
      );
    }

    const { data: seller, error: sellerError } = await supabase
      .from('seller_profiles')
      .select('id, brand_name')
      .eq('user_id', user_id)
      .maybeSingle();

    if (sellerError || !seller) {
      return new Response(
        JSON.stringify({ success: false, sent: false, reason: 'Não é seller' }),
        { status: 200, headers: { ...getCorsHeaders(origin), 'Content-Type': 'application/json' } }
      );
    }

    const { count, error: countError } = await supabase
      .from('products')
      .select('id', { count: 'exact', head: true })
      .eq('seller_id', seller.id);

    if (countError || (count ?? 0) >= 1) {
      return new Response(
        JSON.stringify({ success: true, sent: false, reason: 'Seller já tem produto(s)' }),
        { status: 200, headers: { ...getCorsHeaders(origin), 'Content-Type': 'application/json' } }
      );
    }

    const nome_seller = userData.user.user_metadata?.name || userData.user.email?.split('@')[0] || 'Vendedor';
    const appUrl = Deno.env.get('VITE_APP_URL') || Deno.env.get('APP_URL') || 'https://www.modifybr.com.br';
    const dashboardUrl = `${appUrl}/area-do-vendedor`;

    const esc = (s: string) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
    const contentHtml = `
    <h2>Olá, ${esc(nome_seller)}!</h2>
    <p>Que bom ter você com a gente. A Modify é um espaço feito para marcas independentes como a sua encontrarem clientes que valorizam peças únicas e com história.</p>
    <p>Para sua loja começar a vender, você precisa:</p>
    <ol>
      <li>Cadastrar seus produtos com fotos e descrições</li>
      <li>Configurar suas opções de envio</li>
      <li>Revisar os dados da sua loja</li>
    </ol>
    <p>Preparamos um guia completo para te ajudar nesse processo. Ele está disponível no seu painel.</p>
    <div style="text-align: center;">
      <a href="${esc(dashboardUrl)}" style="display:inline-block;background:#7EBFE6;color:white !important;padding:12px 24px;text-decoration:none;border-radius:6px;margin:16px 0;font-weight:600;">Acessar minha loja</a>
    </div>
    <p>Se tiver qualquer dúvida, é só responder este e-mail ou abrir um ticket pelo painel.</p>
  `;
    const html = `<!DOCTYPE html>
<html lang="pt-BR">
<head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1.0"><title>Bem-vindo à Modify</title>
<style>body{font-family:Arial,sans-serif;line-height:1.6;color:#333;margin:0}.container{max-width:600px;margin:0 auto;padding:20px}.header{background:#FAFAFA;padding:24px 20px;text-align:center;border-radius:8px 8px 0 0}.content{padding:30px;background:#f9f9f9;border:1px solid #eee;border-top:4px solid #e6a57e}.footer{text-align:center;padding:20px;color:#666;font-size:14px}</style>
</head>
<body><div class="container"><div class="header"><p>Bem-vindo à Modify</p></div><div class="content">${contentHtml}</div><div class="footer"><p>© 2024 Modify. Todos os direitos reservados.</p><p>Este é um email automático, não responda.</p></div></div></body></html>`;

    const text = `Olá, ${nome_seller}!\n\nQue bom ter você com a gente. A Modify é um espaço feito para marcas independentes como a sua.\n\nPara sua loja começar a vender: 1) Cadastrar produtos 2) Configurar envio 3) Revisar dados da loja.\n\nAcesse: ${dashboardUrl}\n\nEquipe Modify`;

    const { error: emailError } = await supabase.functions.invoke('send-email', {
      body: {
        to: userData.user.email,
        subject: `Bem-vindo à Modify, ${nome_seller}! Veja como começar`,
        html,
        text,
      },
    });

    if (emailError) {
      console.error('[send-welcome-seller] Erro ao enviar email:', emailError);
      return new Response(
        JSON.stringify({ success: false, error: 'Erro ao enviar email' }),
        { status: 500, headers: { ...getCorsHeaders(origin), 'Content-Type': 'application/json' } }
      );
    }

    return new Response(
      JSON.stringify({ success: true, sent: true }),
      { status: 200, headers: { ...getCorsHeaders(origin), 'Content-Type': 'application/json' } }
    );
  } catch (e) {
    console.error('[send-welcome-seller]', e);
    return new Response(
      JSON.stringify({ success: false, error: String(e) }),
      { status: 500, headers: { ...getCorsHeaders(req.headers.get('origin')), 'Content-Type': 'application/json' } }
    );
  }
});
