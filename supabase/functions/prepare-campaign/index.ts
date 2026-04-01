import 'jsr:@supabase/functions-js/edge-runtime.d.ts';

const SUPABASE_URL = Deno.env.get('SUPABASE_URL')!;
const SUPABASE_SERVICE_ROLE_KEY = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;

const SUCCESS_STATUSES = ['PAYMENT_CONFIRMED', 'IN_PRODUCTION', 'READY_TO_SHIP', 'SHIPPED', 'DELIVERED', 'COMPLETED'];

function getCorsHeaders() {
  return {
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
    'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
    'Content-Type': 'application/json',
  };
}

function randomSuffix(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let result = '';
  for (let i = 0; i < 4; i++) {
    result += chars[Math.floor(Math.random() * chars.length)];
  }
  return result;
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

    // 1. Fetch campaign
    const { data: campaign, error: campaignErr } = await supabase
      .from('coupon_campaigns')
      .select('*')
      .eq('id', campaign_id)
      .single();

    if (campaignErr || !campaign) {
      return new Response(JSON.stringify({ success: false, error: 'Campaign not found' }), { status: 404, headers: getCorsHeaders() });
    }

    // 1b. Verify caller owns this campaign
    const authHeader = req.headers.get('Authorization');
    if (!authHeader) {
      return new Response(JSON.stringify({ success: false, error: 'Unauthorized' }), { status: 401, headers: getCorsHeaders() });
    }

    const token = authHeader.replace('Bearer ', '');
    const { data: { user }, error: authError } = await supabase.auth.getUser(token);
    if (authError || !user) {
      return new Response(JSON.stringify({ success: false, error: 'Unauthorized' }), { status: 401, headers: getCorsHeaders() });
    }

    const { data: sellerProfile } = await supabase
      .from('seller_profiles')
      .select('id')
      .eq('user_id', user.id)
      .single();

    if (!sellerProfile || sellerProfile.id !== campaign.seller_id) {
      return new Response(JSON.stringify({ success: false, error: 'Forbidden' }), { status: 403, headers: getCorsHeaders() });
    }

    // 2. Fetch all successful orders for this seller (all-time)
    const { data: orders, error: ordersErr } = await supabase
      .from('orders')
      .select('user_id, created_at')
      .eq('seller_id', campaign.seller_id)
      .in('status', SUCCESS_STATUSES)
      .limit(10000);

    if (ordersErr) {
      return new Response(JSON.stringify({ success: false, error: 'Failed to fetch orders' }), { status: 500, headers: getCorsHeaders() });
    }

    // 3. Build customer map and classify into segments (RFM)
    const customers: Record<string, { count: number; lastPurchase: Date }> = {};
    (orders || []).forEach((o: { user_id: string; created_at: string }) => {
      if (!o.user_id) return;
      if (!customers[o.user_id]) {
        customers[o.user_id] = { count: 0, lastPurchase: new Date(0) };
      }
      customers[o.user_id].count++;
      const d = new Date(o.created_at);
      if (d > customers[o.user_id].lastPurchase) customers[o.user_id].lastPurchase = d;
    });

    const today = new Date();
    const targetKeys = campaign.target_segment_keys as string[];
    const segmentCustomerIds: string[] = [];

    for (const [userId, data] of Object.entries(customers)) {
      const daysSince = Math.floor((today.getTime() - data.lastPurchase.getTime()) / (1000 * 60 * 60 * 24));
      const recency = daysSince <= 90 ? 'recent' : daysSince <= 180 ? 'distant' : 'very_distant';
      const frequency = data.count === 1 ? 'new' : data.count <= 3 ? 'recurring' : 'loyal';
      const key = `${recency}_${frequency}`;

      if (targetKeys.includes(key)) {
        segmentCustomerIds.push(userId);
      }
    }

    const totalSegment = segmentCustomerIds.length;

    // 4. Filter: marketing_emails opt-in
    const eligibleIds: string[] = [];
    for (const userId of segmentCustomerIds) {
      const { data: profile } = await supabase
        .from('users')
        .select('id, marketing_emails')
        .eq('id', userId)
        .maybeSingle();

      if (!profile || profile.marketing_emails === false) continue;
      eligibleIds.push(userId);
    }

    // 5. Filter: coupon_email_log (30-day rule)
    const thirtyDaysAgo = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString();
    const finalIds: string[] = [];

    for (const userId of eligibleIds) {
      const { data: recentLog } = await supabase
        .from('coupon_email_log')
        .select('id')
        .eq('customer_id', userId)
        .gte('sent_at', thirtyDaysAgo)
        .limit(1);

      if (recentLog && recentLog.length > 0) continue;
      finalIds.push(userId);
    }

    const excluded = totalSegment - finalIds.length;

    // 6. Generate unique codes
    const prefix = (campaign.code_prefix as string).toUpperCase();
    const codes: { code: string; customer_id: string }[] = [];

    const usedSuffixes = new Set<string>();
    for (const userId of finalIds) {
      let suffix: string;
      let attempts = 0;
      do {
        suffix = randomSuffix();
        attempts++;
      } while (usedSuffixes.has(suffix) && attempts < 100);

      usedSuffixes.add(suffix);
      codes.push({ code: `${prefix}-${suffix}`, customer_id: userId });
    }

    // Verify uniqueness against DB
    if (codes.length > 0) {
      const allCodes = codes.map((c) => c.code);
      const { data: existing } = await supabase
        .from('coupon_codes')
        .select('code')
        .in('code', allCodes);

      const existingSet = new Set((existing || []).map((e: { code: string }) => e.code));
      for (const entry of codes) {
        while (existingSet.has(entry.code)) {
          entry.code = `${prefix}-${randomSuffix()}`;
        }
      }
    }

    // 7. Insert coupon_codes
    if (codes.length > 0) {
      const rows = codes.map((c) => ({
        campaign_id,
        code: c.code,
        customer_id: c.customer_id,
        status: 'pending',
      }));

      const { error: insertErr } = await supabase.from('coupon_codes').insert(rows);

      if (insertErr) {
        console.error('[prepare-campaign] insert codes error:', insertErr);
        return new Response(JSON.stringify({ success: false, error: 'Failed to create codes' }), { status: 500, headers: getCorsHeaders() });
      }
    }

    // 8. Update campaign total_codes
    await supabase
      .from('coupon_campaigns')
      .update({ total_codes: codes.length })
      .eq('id', campaign_id);

    return new Response(JSON.stringify({
      success: true,
      totalSegment,
      eligible: codes.length,
      excluded,
    }), { status: 200, headers: getCorsHeaders() });

  } catch (err) {
    console.error('[prepare-campaign] error:', err);
    return new Response(JSON.stringify({ success: false, error: String(err) }), { status: 500, headers: getCorsHeaders() });
  }
});
