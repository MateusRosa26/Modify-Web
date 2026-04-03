import 'jsr:@supabase/functions-js/edge-runtime.d.ts';

const SUPABASE_URL = Deno.env.get('SUPABASE_URL')!;
const SUPABASE_SERVICE_ROLE_KEY = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
const APP_URL = Deno.env.get('APP_URL') || 'https://www.modifybr.com.br';

const BATCH_SIZE = 10;
const MAX_DISPATCH_ITERATIONS = 50;

// ---------------------------------------------------------------------------
// Helpers HTML (inline — mesmo padrão das outras edge functions de email)
// ---------------------------------------------------------------------------

function escapeHtml(text: string): string {
  if (text == null) return '';
  const map: Record<string, string> = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#039;' };
  return String(text).replace(/[&<>"']/g, (ch) => map[ch] ?? ch);
}

function sanitizeUrl(url: string): string {
  if (!url) return '#';
  try {
    const parsed = new URL(url);
    if (['http:', 'https:', 'mailto:'].includes(parsed.protocol)) return url;
    return '#';
  } catch {
    return '#';
  }
}

// ---------------------------------------------------------------------------
// Template de email — buyer-segment-coupon (inlined)
// ---------------------------------------------------------------------------

interface BuyerSegmentCouponData {
  nome_cliente: string;
  nome_marca: string;
  codigo_cupom: string;
  desconto_texto: string;
  condicoes_texto: string;
  mensagem_tipo: 'reengajamento' | 'boas_vindas' | 'fidelidade' | 'geral';
  loja_url: string;
}

const MENSAGENS: Record<string, { titulo: (marca: string) => string; corpo: string }> = {
  reengajamento: {
    titulo: (marca) => `Sentimos sua falta na ${marca}!`,
    corpo: 'Faz um tempo que você não nos visita. Preparamos um desconto especial para você voltar:',
  },
  boas_vindas: {
    titulo: (marca) => `Obrigada por comprar na ${marca}!`,
    corpo: 'Para agradecer sua primeira compra, separamos um presente exclusivo:',
  },
  fidelidade: {
    titulo: (marca) => `Você é especial para a ${marca}!`,
    corpo: 'Como agradecimento pela sua fidelidade, aqui vai um mimo:',
  },
  geral: {
    titulo: (marca) => `A ${marca} tem uma oferta para você!`,
    corpo: 'Preparamos uma oferta especial:',
  },
};

function buyerSegmentCouponTemplate(data: BuyerSegmentCouponData): { subject: string; html: string; text: string } {
  const { nome_cliente, nome_marca, codigo_cupom, desconto_texto, condicoes_texto, mensagem_tipo, loja_url } = data;

  const msg = MENSAGENS[mensagem_tipo] || MENSAGENS.geral;
  const url = sanitizeUrl(loja_url);
  const safeName = escapeHtml(nome_cliente);
  const safeMarca = escapeHtml(nome_marca);
  const safeCodigo = escapeHtml(codigo_cupom);
  const safeDesconto = escapeHtml(desconto_texto);
  const safeCondicoes = escapeHtml(condicoes_texto);

  const subject = msg.titulo(nome_marca);
  const year = new Date().getFullYear();
  const preheaderPadding = Array(100).fill('&#847;&zwnj;&nbsp;').join('');

  const html = `<!DOCTYPE html>
<html lang="pt-BR">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>${escapeHtml(subject)}</title>
</head>
<body bgcolor="#f5f5f5" style="margin:0;padding:0;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Arial,sans-serif;">
  <div style="display:none;font-size:1px;line-height:1px;max-height:0px;max-width:0px;opacity:0;overflow:hidden;">
    ${safeDesconto} esperando por você na ${safeMarca}
  </div>
  <div style="display:none;max-height:0;overflow:hidden;">${preheaderPadding}</div>

  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" bgcolor="#f5f5f5">
    <tr><td align="center" style="padding:24px 8px;">
      <table role="presentation" width="600" cellpadding="0" cellspacing="0" border="0" style="max-width:600px;width:100%;background:#ffffff;border-radius:12px;overflow:hidden;">
        <tr><td style="height:3px;background:linear-gradient(90deg,#e6a57e,#d4956e);font-size:0;line-height:0;" height="3">&nbsp;</td></tr>
        <tr><td style="padding:16px 24px;border-bottom:1px solid #f0f0f0;">
          <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">
            <tr>
              <td width="32" style="width:32px;">
                <div style="width:32px;height:32px;background:#e6a57e;border-radius:8px;text-align:center;line-height:32px;font-size:14px;font-weight:700;color:#ffffff;">M</div>
              </td>
              <td width="10" style="width:10px;"></td>
              <td style="font-size:14px;font-weight:700;letter-spacing:1.5px;color:#1a1a1a;">MODIFY</td>
              <td align="right">
                <span style="font-size:9px;color:#737373;background:#f5f5f5;padding:3px 8px;border-radius:4px;">Oferta Exclusiva</span>
              </td>
            </tr>
          </table>
        </td></tr>
        <tr><td style="padding:28px 24px;">
          <p style="font-size:20px;font-weight:700;color:#1a1a1a;margin:0 0 12px;">${safeName}, ${escapeHtml(msg.titulo(nome_marca).replace(nome_marca, '').replace(/!$/, ''))}<strong>${safeMarca}</strong>!</p>
          <p style="font-size:14px;color:#404040;line-height:1.6;margin:0 0 20px;">${escapeHtml(msg.corpo)}</p>
          <table width="100%" cellpadding="0" cellspacing="0" border="0" style="margin:0 0 20px;">
            <tr>
              <td align="center" style="background:#faf5f0;border-radius:12px;padding:24px;">
                <p style="font-size:12px;color:#737373;margin:0 0 8px;text-transform:uppercase;letter-spacing:1px;">Seu cupom exclusivo</p>
                <p style="font-size:28px;font-weight:800;color:#1a1a1a;margin:0 0 8px;letter-spacing:2px;">${safeCodigo}</p>
                <p style="font-size:16px;font-weight:600;color:#e6a57e;margin:0 0 4px;">${safeDesconto}</p>
                <p style="font-size:12px;color:#737373;margin:0;">${safeCondicoes}</p>
              </td>
            </tr>
          </table>
          <table role="presentation" cellpadding="0" cellspacing="0" border="0" style="margin:0 auto;">
            <tr>
              <td align="center" bgcolor="#e6a57e" style="border-radius:8px;padding:12px 32px;text-align:center;">
                <a href="${escapeHtml(url)}" style="color:#ffffff;font-size:13px;font-weight:600;text-decoration:none;display:inline-block;">
                  Usar meu cupom
                </a>
              </td>
            </tr>
          </table>
          <div style="border-top:1px solid #f0f0f0;padding-top:16px;margin-top:24px;">
            <p style="font-size:13px;color:#a3a3a3;margin:0;">Equipe Modify</p>
          </div>
        </td></tr>
        <tr><td style="padding:16px 24px;background:#fafafa;border-top:1px solid #f0f0f0;border-radius:0 0 12px 12px;text-align:center;">
          <a href="${APP_URL}/user/orders" style="color:#737373;font-size:11px;text-decoration:none;">Minha conta</a>
          <span style="color:#d4d4d4;margin:0 6px;font-size:11px;">·</span>
          <a href="${APP_URL}/user/support" style="color:#737373;font-size:11px;text-decoration:none;">Suporte</a>
          <span style="color:#d4d4d4;margin:0 6px;font-size:11px;">·</span>
          <a href="${APP_URL}" style="color:#737373;font-size:11px;text-decoration:none;">modifybr.com.br</a>
          <br><br>
          <a href="${APP_URL}/unsubscribe" style="color:#a3a3a3;font-size:10px;text-decoration:underline;">Cancelar inscrição</a>
          &nbsp;·&nbsp; <span style="font-size:10px;color:#a3a3a3;">Modify · São Paulo, SP, Brasil</span>
          <p style="font-size:10px;color:#a3a3a3;margin-top:8px;margin-bottom:0;">Este é um email automático — não responda diretamente.</p>
          <p style="font-size:10px;color:#a3a3a3;margin-top:4px;margin-bottom:0;">© ${year} Modify</p>
        </td></tr>
      </table>
    </td></tr>
  </table>
</body>
</html>`;

  const text = `${nome_cliente}, ${msg.titulo(nome_marca)}\n\n${msg.corpo}\n\nSeu cupom: ${codigo_cupom}\n${desconto_texto}\n${condicoes_texto}\n\nUsar cupom: ${url}`;

  return { subject, html, text };
}

// ---------------------------------------------------------------------------
// Helpers de campanha
// ---------------------------------------------------------------------------

function getCorsHeaders() {
  return {
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
    'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
    'Content-Type': 'application/json',
  };
}

function getMensagemTipo(sourceType: string, segmentKeys: string[]): 'reengajamento' | 'boas_vindas' | 'fidelidade' | 'geral' {
  if (segmentKeys.some((k) => k.startsWith('distant') || k.startsWith('very_distant'))) return 'reengajamento';
  if (segmentKeys.some((k) => k === 'recent_new')) return 'boas_vindas';
  if (segmentKeys.some((k) => k.includes('loyal') || k.includes('recurring'))) return 'fidelidade';
  return 'geral';
}

function formatDescontoTexto(discountType: string, discountValue: number): string {
  if (discountType === 'free_shipping') return 'Frete grátis';
  if (discountType === 'percentage') return `${discountValue}% de desconto`;
  return `R$ ${discountValue.toFixed(2).replace('.', ',')} de desconto`;
}

function formatCondicoes(validUntil: string, minPurchase: number | null): string {
  const parts: string[] = [];
  const date = new Date(validUntil);
  parts.push(`Válido até ${date.toLocaleDateString('pt-BR')}`);
  if (minPurchase && minPurchase > 0) {
    parts.push(`Compra mínima: R$ ${minPurchase.toFixed(2).replace('.', ',')}`);
  }
  parts.push('Uso único e pessoal');
  return parts.join('. ');
}

Deno.serve(async (req: Request) => {
  if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: getCorsHeaders() });
  if (req.method !== 'POST') {
    return new Response(JSON.stringify({ success: false, error: 'Method not allowed' }), { status: 405, headers: getCorsHeaders() });
  }

  try {
    const { createClient } = await import('jsr:@supabase/supabase-js@2');
    const supabase = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY);

    const { campaign_id } = await req.json();
    if (!campaign_id) {
      return new Response(JSON.stringify({ success: false, error: 'campaign_id required' }), { status: 400, headers: getCorsHeaders() });
    }

    // 1. Auth check BEFORE fetching campaign data
    const internalSecret = req.headers.get('X-Internal-Secret');
    const isInternalCall = internalSecret === SUPABASE_SERVICE_ROLE_KEY;

    if (!isInternalCall) {
      const authHeader = req.headers.get('Authorization');
      if (!authHeader) {
        return new Response(JSON.stringify({ success: false, error: 'Unauthorized' }), { status: 401, headers: getCorsHeaders() });
      }

      const token = authHeader.replace('Bearer ', '');
      const { data: { user }, error: authError } = await supabase.auth.getUser(token);
      if (authError || !user) {
        return new Response(JSON.stringify({ success: false, error: 'Unauthorized' }), { status: 401, headers: getCorsHeaders() });
      }

      // Verify caller owns this campaign before exposing any data
      const { data: callerSellerProfile } = await supabase
        .from('seller_profiles')
        .select('id')
        .eq('user_id', user.id)
        .single();

      if (!callerSellerProfile) {
        return new Response(JSON.stringify({ success: false, error: 'Forbidden' }), { status: 403, headers: getCorsHeaders() });
      }

      const { data: campaignOwnership } = await supabase
        .from('coupon_campaigns')
        .select('seller_id')
        .eq('id', campaign_id)
        .single();

      if (!campaignOwnership || campaignOwnership.seller_id !== callerSellerProfile.id) {
        return new Response(JSON.stringify({ success: false, error: 'Forbidden' }), { status: 403, headers: getCorsHeaders() });
      }
    }

    // 2. Fetch campaign (auth already validated)
    const { data: campaign, error: campaignErr } = await supabase
      .from('coupon_campaigns')
      .select('*')
      .eq('id', campaign_id)
      .single();

    if (campaignErr || !campaign) {
      return new Response(JSON.stringify({ success: false, error: 'Campaign not found' }), { status: 404, headers: getCorsHeaders() });
    }

    // 3. Fetch seller brand name
    const { data: sellerProfile } = await supabase
      .from('seller_profiles')
      .select('brand_name, user_id')
      .eq('id', campaign.seller_id)
      .single();

    const brandName = sellerProfile?.brand_name || 'Loja';

    // 4. Fetch pending codes (batch)
    const { data: pendingCodes, error: codesErr } = await supabase
      .from('coupon_codes')
      .select('id, code, customer_id')
      .eq('campaign_id', campaign_id)
      .eq('status', 'pending')
      .limit(BATCH_SIZE);

    if (codesErr) {
      return new Response(JSON.stringify({ success: false, error: 'Failed to fetch codes' }), { status: 500, headers: getCorsHeaders() });
    }

    // 4b. Max iteration guard — prevent infinite self-invocation loops
    const { count: totalCodes } = await supabase
      .from('coupon_codes')
      .select('id', { count: 'exact', head: true })
      .eq('campaign_id', campaign_id);

    const { count: pendingCount } = await supabase
      .from('coupon_codes')
      .select('id', { count: 'exact', head: true })
      .eq('campaign_id', campaign_id)
      .eq('status', 'pending');

    const currentIteration = Math.floor(((totalCodes || 0) - (pendingCount || 0)) / BATCH_SIZE);
    if (currentIteration >= MAX_DISPATCH_ITERATIONS) {
      console.error(`[dispatch] max iterations (${MAX_DISPATCH_ITERATIONS}) reached for campaign ${campaign_id}`);
      await supabase
        .from('coupon_campaigns')
        .update({ dispatch_status: 'completed' })
        .eq('id', campaign_id);

      return new Response(JSON.stringify({
        success: true,
        sent: 0,
        failed: 0,
        remaining: pendingCount || 0,
        warning: 'Max dispatch iterations reached',
      }), { status: 200, headers: getCorsHeaders() });
    }

    // 5. If no pending codes, mark campaign completed
    if (!pendingCodes || pendingCodes.length === 0) {
      await supabase
        .from('coupon_campaigns')
        .update({ dispatch_status: 'completed' })
        .eq('id', campaign_id);

      return new Response(JSON.stringify({ success: true, sent: 0, failed: 0, remaining: 0 }), { status: 200, headers: getCorsHeaders() });
    }

    // 6. Update campaign to dispatching
    await supabase
      .from('coupon_campaigns')
      .update({ dispatch_status: 'dispatching' })
      .eq('id', campaign_id);

    // 7. Process batch
    const descontoTexto = formatDescontoTexto(campaign.discount_type, campaign.discount_value);
    const condicoesTexto = formatCondicoes(campaign.valid_until, campaign.min_purchase_amount);
    const mensagemTipo = getMensagemTipo(campaign.source_type, campaign.target_segment_keys || []);
    const lojaUrl = `https://www.modifybr.com.br/loja/${sellerProfile?.user_id || ''}`;

    let sent = 0;
    let failed = 0;

    for (const codeRow of pendingCodes) {
      try {
        const { data: { user }, error: userErr } = await supabase.auth.admin.getUserById(codeRow.customer_id);

        if (userErr || !user?.email) {
          console.error(`[dispatch] no email for ${codeRow.customer_id}:`, userErr);
          failed++;
          continue;
        }

        const nomeCliente = (user.user_metadata as { name?: string })?.name || user.email.split('@')[0] || 'Cliente';

        const email = buyerSegmentCouponTemplate({
          nome_cliente: nomeCliente,
          nome_marca: brandName,
          codigo_cupom: codeRow.code,
          desconto_texto: descontoTexto,
          condicoes_texto: condicoesTexto,
          mensagem_tipo: mensagemTipo,
          loja_url: lojaUrl,
        });

        const { error: emailErr } = await supabase.functions.invoke('send-email', {
          body: { to: user.email, subject: email.subject, html: email.html, text: email.text },
        });

        if (emailErr) {
          console.error(`[dispatch] send failed for ${codeRow.code}:`, emailErr);
          failed++;
          continue;
        }

        const now = new Date().toISOString();
        await supabase
          .from('coupon_codes')
          .update({ status: 'sent', email_sent_at: now })
          .eq('id', codeRow.id);

        await supabase
          .from('coupon_email_log')
          .insert({
            customer_id: codeRow.customer_id,
            campaign_id: campaign_id,
            seller_id: campaign.seller_id,
            sent_at: now,
          });

        sent++;
      } catch (err) {
        console.error(`[dispatch] error processing ${codeRow.code}:`, err);
        failed++;
      }
    }

    // 8. Check remaining and self-invoke if needed
    const { count: remaining } = await supabase
      .from('coupon_codes')
      .select('id', { count: 'exact', head: true })
      .eq('campaign_id', campaign_id)
      .eq('status', 'pending');

    if (remaining && remaining > 0) {
      fetch(`${SUPABASE_URL}/functions/v1/dispatch-campaign-emails`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${SUPABASE_SERVICE_ROLE_KEY}`,
          'X-Internal-Secret': SUPABASE_SERVICE_ROLE_KEY,
        },
        body: JSON.stringify({ campaign_id }),
      }).catch((err: unknown) => {
        console.error('[dispatch] self-invoke failed:', err);
      });
    } else {
      await supabase
        .from('coupon_campaigns')
        .update({ dispatch_status: 'completed' })
        .eq('id', campaign_id);
    }

    return new Response(JSON.stringify({
      success: true,
      sent,
      failed,
      remaining: remaining || 0,
    }), { status: 200, headers: getCorsHeaders() });

  } catch (err) {
    console.error('[dispatch-campaign-emails] error:', err);
    return new Response(JSON.stringify({ success: false, error: String(err) }), { status: 500, headers: getCorsHeaders() });
  }
});
