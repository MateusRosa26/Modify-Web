/**
 * Edge Function: notify-ticket-resolved (S19 / B12)
 * Chamada quando um ticket é marcado como resolvido.
 * Envia S19 (seller) ou B12 (buyer) conforme user_type do autor do ticket.
 * Envia apenas 1 vez por ticket (resolved_email_sent_at).
 */

import 'jsr:@supabase/functions-js/edge-runtime.d.ts';
import { sellerTicketResolvedTemplate } from '../_shared/email/templates/seller-ticket-resolved.ts';
import { buyerTicketResolvedTemplate } from '../_shared/email/templates/buyer-ticket-resolved.ts';
import { insertNotification } from '../_shared/notifications.ts';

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

    const email = isSeller
      ? sellerTicketResolvedTemplate({ nome_seller: displayName, numero_ticket, assunto_ticket })
      : buyerTicketResolvedTemplate({ nome_cliente: displayName, numero_ticket, assunto_ticket });

    const { error: emailError } = await supabase.functions.invoke('send-email', {
      body: { to: user.email, subject: email.subject, html: email.html, text: email.text },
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

    // Notificação in-app
    await insertNotification(supabase, {
      user_id: t.user_id,
      type: 'ticket_resolved',
      title: `Ticket #${numero_ticket} resolvido`,
      body: assunto_ticket,
      action_url: isSeller ? '/vendedor/suporte' : '/minha-conta/suporte',
      metadata: { ticket_id: String(ticket_id), ticket_number: numero_ticket },
      idempotency_key: `ticket_resolved_${ticket_id}`,
    });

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
