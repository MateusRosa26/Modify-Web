/**
 * Edge Function: notify-ticket-resolved (S19 / B12)
 * Chamada quando um ticket é marcado como resolvido.
 * Envia S19 (seller) ou B12 (buyer) conforme user_type do autor do ticket.
 * Envia apenas 1 vez por ticket (resolved_email_sent_at).
 */

import 'jsr:@supabase/functions-js/edge-runtime.d.ts';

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

const esc = (s: string) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

const LAYOUT = (title: string, header: string, subtitle: string, content: string) =>
  `<!DOCTYPE html><html lang="pt-BR"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1.0"><title>${esc(title)}</title><style>body{font-family:Arial,sans-serif;line-height:1.6;color:#333;margin:0}.container{max-width:600px;margin:0 auto;padding:20px}.header{background:#FAFAFA;padding:24px 20px;text-align:center;border-radius:8px 8px 0 0}.content{padding:30px;background:#f9f9f9;border:1px solid #eee;border-top:4px solid #e6a57e}.footer{text-align:center;padding:20px;color:#666;font-size:14px}</style></head><body><div class="container"><div class="header"><p>${esc(header)}</p><p style="margin:4px 0 0 0;font-size:14px;color:#404040">${esc(subtitle)}</p></div><div class="content">${content}</div><div class="footer"><p>© 2024 Modify. Todos os direitos reservados.</p><p>Este é um email automático, não responda.</p></div></div></body></html>`;

function buildS19Html(nome_seller: string, numero_ticket: string, assunto_ticket: string) {
  return `
    <h2>Olá, ${esc(nome_seller)}!</h2>
    <p>Informamos que o seu ticket de suporte #${esc(numero_ticket)} foi resolvido.</p>
    <div style="background:#e5e7eb;padding:15px;border-radius:6px;margin:16px 0;">
      <p style="margin:8px 0;"><strong>Resumo:</strong></p>
      <p style="margin:8px 0;">Ticket: #${esc(numero_ticket)}</p>
      <p style="margin:8px 0;">Assunto: ${esc(assunto_ticket)}</p>
      <p style="margin:8px 0;">Status: Resolvido</p>
    </div>
    <p>Se o problema não foi resolvido ou se você precisa de mais ajuda, é só responder este e-mail que reabriremos o ticket.</p>
    <p>Equipe Modify</p>
  `;
}

function buildB12Html(nome_cliente: string, numero_ticket: string, assunto_ticket: string) {
  return `
    <h2>Olá, ${esc(nome_cliente)}!</h2>
    <p>Seu ticket de suporte #${esc(numero_ticket)} foi resolvido.</p>
    <div style="background:#e5e7eb;padding:15px;border-radius:6px;margin:16px 0;">
      <p style="margin:8px 0;"><strong>Resumo:</strong></p>
      <p style="margin:8px 0;">Ticket: #${esc(numero_ticket)}</p>
      <p style="margin:8px 0;">Assunto: ${esc(assunto_ticket)}</p>
      <p style="margin:8px 0;">Status: Resolvido</p>
    </div>
    <p>Se você ainda precisar de ajuda com este assunto, é só responder este e-mail e reabriremos seu ticket.</p>
    <p>Obrigado por contar com a Modify.</p>
    <p>Equipe Modify</p>
  `;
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
    const ticket_id = body.ticket_id ?? body.ticketId;

    if (!ticket_id) {
      return new Response(
        JSON.stringify({ success: false, error: 'ticket_id é obrigatório' }),
        { status: 400, headers: getCorsHeaders() }
      );
    }

    const { createClient } = await import('jsr:@supabase/supabase-js@2');
    const supabase = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY);

    const { data: ticket, error: ticketError } = await supabase
      .from('support_tickets')
      .select('id, user_id, ticket_number, subject, status, resolved_email_sent_at')
      .eq('id', ticket_id)
      .single();

    if (ticketError || !ticket) {
      return new Response(
        JSON.stringify({ success: false, error: 'Ticket não encontrado' }),
        { status: 404, headers: getCorsHeaders() }
      );
    }

    const t = ticket as { status: string; resolved_email_sent_at?: string; user_id: string; ticket_number: string; subject: string };
    if (t.status !== 'resolved') {
      return new Response(
        JSON.stringify({ success: true, sent: false, reason: 'Ticket não está resolvido' }),
        { status: 200, headers: getCorsHeaders() }
      );
    }

    if (t.resolved_email_sent_at) {
      return new Response(
        JSON.stringify({ success: true, sent: false, reason: 'E-mail já enviado para este ticket' }),
        { status: 200, headers: getCorsHeaders() }
      );
    }

    const { data: userRow, error: userError } = await supabase
      .from('users')
      .select('id, user_type')
      .eq('id', t.user_id)
      .maybeSingle();

    if (userError || !userRow) {
      return new Response(
        JSON.stringify({ success: false, error: 'Usuário do ticket não encontrado' }),
        { status: 404, headers: getCorsHeaders() }
      );
    }

    const { data: { user } } = await supabase.auth.admin.getUserById(t.user_id);
    if (!user?.email) {
      return new Response(
        JSON.stringify({ success: false, error: 'E-mail do usuário não encontrado' }),
        { status: 404, headers: getCorsHeaders() }
      );
    }

    const userType = (userRow as { user_type?: string }).user_type;
    const displayName = (user as { user_metadata?: { name?: string } }).user_metadata?.name || user.email?.split('@')[0] || 'Usuário';
    const numero_ticket = t.ticket_number;
    const assunto_ticket = t.subject || 'Suporte';

    const isSeller = userType === 'SELLER';
    const subject = `Seu ticket #${numero_ticket} foi resolvido`;
    let html: string;

    if (isSeller) {
      html = LAYOUT(
        `Ticket #${numero_ticket} resolvido`,
        'Ticket resolvido',
        `#${numero_ticket}`,
        buildS19Html(displayName, numero_ticket, assunto_ticket)
      );
    } else {
      html = LAYOUT(
        `Ticket #${numero_ticket} resolvido`,
        'Ticket resolvido',
        `#${numero_ticket}`,
        buildB12Html(displayName, numero_ticket, assunto_ticket)
      );
    }

    const text = `Seu ticket #${numero_ticket} foi resolvido. Assunto: ${assunto_ticket}. Se precisar de mais ajuda, responda este e-mail. Equipe Modify`;

    const { error: emailError } = await supabase.functions.invoke('send-email', {
      body: { to: user.email, subject, html, text },
    });

    if (emailError) {
      console.error('[notify-ticket-resolved] send-email:', emailError);
      return new Response(
        JSON.stringify({ success: false, error: 'Erro ao enviar e-mail' }),
        { status: 500, headers: getCorsHeaders() }
      );
    }

    await supabase
      .from('support_tickets')
      .update({ resolved_email_sent_at: new Date().toISOString() })
      .eq('id', ticket_id);

    return new Response(
      JSON.stringify({ success: true, sent: true, template: isSeller ? 's19' : 'b12' }),
      { status: 200, headers: getCorsHeaders() }
    );
  } catch (e) {
    console.error('[notify-ticket-resolved]', e);
    return new Response(JSON.stringify({ success: false, error: String(e) }), {
      status: 500,
      headers: getCorsHeaders(),
    });
  }
});
