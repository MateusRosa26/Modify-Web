import 'jsr:@supabase/functions-js/edge-runtime.d.ts';
import { buyerSegmentCouponTemplate } from '../_shared/email/templates/buyer-segment-coupon.ts';

const SUPABASE_URL = Deno.env.get('SUPABASE_URL')!;
const SUPABASE_SERVICE_ROLE_KEY = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;

const BATCH_SIZE = 10;
const MAX_DISPATCH_ITERATIONS = 50;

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

      // Verify caller owns this campaign AND is an approved seller
      const { data: callerSellerProfile } = await supabase
        .from('seller_profiles')
        .select('id')
        .eq('user_id', user.id)
        .eq('approval_status', 'approved')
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

    // 3. Fetch seller brand name (gated por aprovacao — campanha de loja nao aprovada nao envia)
    const { data: sellerProfile } = await supabase
      .from('seller_profiles')
      .select('brand_name, user_id')
      .eq('id', campaign.seller_id)
      .eq('approval_status', 'approved')
      .single();

    if (!sellerProfile) {
      console.warn('[dispatch-campaign-emails] Seller not approved or not found:', campaign.seller_id);
      return new Response(JSON.stringify({ success: false, error: 'Seller not approved' }), { status: 403, headers: getCorsHeaders() });
    }

    const brandName = sellerProfile.brand_name || 'Loja';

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
