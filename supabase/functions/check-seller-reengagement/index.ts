/**
 * Edge Function: check-seller-reengagement (S17)
 * Reengajamento: seller não acessou (último login) há 30 dias.
 * Envio: apenas 1 vez (seller_email_events s17).
 * Chamar por cron 1x/dia.
 */

import 'jsr:@supabase/functions-js/edge-runtime.d.ts';
import { sellerReengagementTemplate } from '../_shared/email/templates/seller-reengagement.ts';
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
      const email = sellerReengagementTemplate({ nome_seller, dashboardUrl });

      const { error: emailError } = await supabase.functions.invoke('send-email', {
        body: { to: user.email, subject: email.subject, html: email.html, text: email.text },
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
