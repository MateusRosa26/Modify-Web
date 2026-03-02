/**
 * Edge Function: check-seller-reengagement (S17)
 * Reengajamento: seller não acessou (último login) há 30 dias.
 * Envio: apenas 1 vez (seller_email_events s17).
 * Chamar por cron 1x/dia.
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

function buildS17Html(data: { nome_seller: string; dashboardUrl: string }) {
  return `
    <h2>Olá, ${esc(data.nome_seller)}!</h2>
    <p>Faz um tempo que você não acessa sua loja na Modify. Sua marca continua publicada e visível para compradores — mas lojas ativas têm muito mais destaque.</p>
    <p><strong>O que você pode fazer agora:</strong></p>
    <ul>
      <li>Adicionar novos produtos para renovar sua vitrine.</li>
      <li>Atualizar fotos e descrições dos produtos existentes.</li>
      <li>Conferir se há mensagens ou pedidos pendentes.</li>
    </ul>
    <div style="text-align: center;">
      <a href="${esc(data.dashboardUrl)}" style="display:inline-block;background:#7EBFE6;color:white !important;padding:12px 24px;text-decoration:none;border-radius:6px;margin:16px 0;font-weight:600;">Acessar minha loja</a>
    </div>
    <p>Se você está enfrentando alguma dificuldade ou tem sugestões, adoraríamos ouvir. É só responder este e-mail.</p>
    <p>Equipe Modify</p>
  `;
}

const LAYOUT = (title: string, header: string, subtitle: string, content: string) =>
  `<!DOCTYPE html><html lang="pt-BR"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1.0"><title>${esc(title)}</title><style>body{font-family:Arial,sans-serif;line-height:1.6;color:#333;margin:0}.container{max-width:600px;margin:0 auto;padding:20px}.header{background:#FAFAFA;padding:24px 20px;text-align:center;border-radius:8px 8px 0 0}.content{padding:30px;background:#f9f9f9;border:1px solid #eee;border-top:4px solid #e6a57e}.footer{text-align:center;padding:20px;color:#666;font-size:14px}</style></head><body><div class="container"><div class="header"><p>${esc(header)}</p><p style="margin:4px 0 0 0;font-size:14px;color:#404040">${esc(subtitle)}</p></div><div class="content">${content}</div><div class="footer"><p>© 2024 Modify. Todos os direitos reservados.</p><p>Este é um email automático, não responda.</p></div></div></body></html>`;

const MS_30_DAYS = 30 * 24 * 60 * 60 * 1000;
const MS_31_DAYS = 31 * 24 * 60 * 60 * 1000;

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
    const minSignIn = new Date(now - MS_31_DAYS).toISOString();
    const maxSignIn = new Date(now - MS_30_DAYS).toISOString();

    const candidateUserIds: string[] = [];
    let page = 1;
    const perPage = 500;

    while (true) {
      const { data: listData, error: listError } = await supabase.auth.admin.listUsers({
        page,
        perPage,
      });
      if (listError) {
        console.error('[check-seller-reengagement] listUsers:', listError);
        return new Response(JSON.stringify({ success: false, error: listError.message }), {
          status: 500,
          headers: getCorsHeaders(),
        });
      }
      const users = listData?.users ?? [];
      for (const u of users) {
        const lastSignIn = (u as { last_sign_in_at?: string }).last_sign_in_at;
        if (!lastSignIn) continue;
        if (lastSignIn >= minSignIn && lastSignIn < maxSignIn) {
          candidateUserIds.push(u.id);
        }
      }
      if (users.length < perPage) break;
      page++;
    }

    if (candidateUserIds.length === 0) {
      return new Response(JSON.stringify({ success: true, sent: 0 }), {
        status: 200,
        headers: getCorsHeaders(),
      });
    }

    const dashboardUrl = `${APP_URL.replace(/\/$/, '')}/seller/dashboard`;
    let sent = 0;

    for (const userId of candidateUserIds) {
      const { data: seller, error: sellerError } = await supabase
        .from('seller_profiles')
        .select('id')
        .eq('user_id', userId)
        .maybeSingle();

      if (sellerError || !seller) continue;

      const sellerId = (seller as { id: string }).id;

      const { data: existing } = await supabase
        .from('seller_email_events')
        .select('seller_id')
        .eq('seller_id', sellerId)
        .eq('event_type', 's17')
        .maybeSingle();

      if (existing) continue;

      const { data: { user } } = await supabase.auth.admin.getUserById(userId);
      if (!user?.email) continue;

      const nome_seller = (user as { user_metadata?: { name?: string } }).user_metadata?.name || user.email?.split('@')[0] || 'Vendedor';
      const html = LAYOUT(
        'Sua loja na Modify está te esperando',
        'Sentimos sua falta',
        `${nome_seller}, sua loja está te esperando`,
        buildS17Html({ nome_seller, dashboardUrl })
      );
      const text = `Olá, ${nome_seller}!\n\nFaz um tempo que você não acessa sua loja na Modify. Sua marca continua publicada. Acesse: ${dashboardUrl}\n\nEquipe Modify`;

      const { error: emailError } = await supabase.functions.invoke('send-email', {
        body: {
          to: user.email,
          subject: `${nome_seller}, sua loja na Modify está te esperando`,
          html,
          text,
        },
      });

      if (emailError) {
        console.error('[check-seller-reengagement] send-email:', emailError);
        continue;
      }

      await supabase.from('seller_email_events').insert({
        seller_id: sellerId,
        event_type: 's17',
        sent_at: new Date().toISOString(),
      });
      sent++;
    }

    return new Response(JSON.stringify({ success: true, sent }), {
      status: 200,
      headers: getCorsHeaders(),
    });
  } catch (e) {
    console.error('[check-seller-reengagement]', e);
    return new Response(JSON.stringify({ success: false, error: String(e) }), {
      status: 500,
      headers: getCorsHeaders(),
    });
  }
});
