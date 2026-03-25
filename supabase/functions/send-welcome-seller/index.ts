/**
 * Edge Function: send-welcome-seller (S3)
 * Envia email de boas-vindas ao seller após verificação de email.
 * Só envia se o seller ainda não tiver cadastrado nenhum produto.
 * Chamada por: verify-email-token e verify-email-code após sucesso (quando for seller).
 */

import 'jsr:@supabase/functions-js/edge-runtime.d.ts';
import { sellerWelcomeTemplate } from '../_shared/email/templates/seller-welcome.ts';
import { APP_URL } from '../_shared/email/layout.ts';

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
    const dashboardUrl = `${APP_URL}/area-do-vendedor`;

    const email = sellerWelcomeTemplate({ nome_seller, dashboardUrl });

    const { error: emailError } = await supabase.functions.invoke('send-email', {
      body: {
        to: userData.user.email,
        subject: email.subject,
        html: email.html,
        text: email.text,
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
