# Coupon Campaigns + Segmented Email Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Connect dashboard insights and customer segments to coupon campaigns with unique codes per customer and automated batch email dispatch.

**Architecture:** New tables (`coupon_campaigns`, `coupon_codes`, `campaign_usage`, `coupon_email_log`) + two edge functions (`prepare-campaign`, `dispatch-campaign-emails`) + new email template + checkout validation extension + campaign management UI tab.

**Tech Stack:** React 19, TypeScript, Supabase (PostgreSQL + Edge Functions + Auth Admin), Resend API, CSS Modules

**Spec:** `docs/superpowers/specs/2026-04-01-coupon-campaigns-segmented-email-design.md`

---

## File Map

### New Files
| File | Responsibility |
|---|---|
| `supabase/migrations/20260401000001_coupon_campaigns.sql` | Tables, indices, triggers, RLS |
| `supabase/functions/prepare-campaign/index.ts` | Server-side segment resolution + code generation |
| `supabase/functions/dispatch-campaign-emails/index.ts` | Batch email dispatch from coupon_codes queue |
| `supabase/functions/_shared/email/templates/buyer-segment-coupon.ts` | Email template for segment coupon |
| `src/hooks/seller/use-seller-campaigns.ts` | CRUD + analytics hook for campaigns |
| `src/components/seller/CampaignModal.tsx` | Modal for creating campaigns with presets |
| `src/components/seller/CampaignModal.module.css` | Styles for campaign modal |
| `src/components/seller/CampaignCard.tsx` | Card component for campaign list |
| `src/components/seller/CampaignCard.module.css` | Styles for campaign card |
| `src/types/campaign.ts` | Shared types for campaigns |

### Modified Files
| File | What Changes |
|---|---|
| `src/hooks/checkout/useValidateCoupon.ts` | Add campaign code validation path |
| `src/hooks/checkout/useCreateOrder.ts` | Add campaign usage recording path |
| `src/pages/seller/coupons/CouponsManagement.tsx` | Add "Campanhas" tab + campaign modal integration |
| `src/components/dashboard/InsightCard.tsx` | Replace Link CTA with callback for campaign insights |
| `src/components/dashboard/CustomerSegmentation.tsx` | Add "Enviar cupom" button per segment |
| `src/pages/seller/analytics/SellerAnalyticsPro.tsx` | Wire campaign modal to insights + segments |
| `src/hooks/dashboard/constants.ts` | Add campaign presets map |
| `src/utils/email/templates.ts` | Add buyer_segment_coupon to barrel export |
| `src/utils/email/templates/buyer-segment-coupon.ts` | Frontend copy of template (for EmailService) |

---

## Task 1: Database Migration

**Files:**
- Create: `supabase/migrations/20260401000001_coupon_campaigns.sql`

- [ ] **Step 1: Write the migration file**

```sql
-- ============================================================
-- Coupon Campaigns: tables, indices, triggers, RLS
-- ============================================================

-- 1. coupon_campaigns (cupom pai)
CREATE TABLE IF NOT EXISTS coupon_campaigns (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  seller_id uuid NOT NULL REFERENCES seller_profiles(id) ON DELETE CASCADE,
  code_prefix text NOT NULL,
  discount_type text NOT NULL CHECK (discount_type IN ('percentage', 'fixed', 'free_shipping')),
  discount_value numeric NOT NULL DEFAULT 0,
  min_purchase_amount numeric,
  max_discount_amount numeric,
  valid_from timestamptz NOT NULL DEFAULT now(),
  valid_until timestamptz NOT NULL,
  source_type text NOT NULL CHECK (source_type IN ('insight', 'segment', 'manual')),
  source_key text,
  target_segment_keys text[] NOT NULL DEFAULT '{}',
  total_codes integer NOT NULL DEFAULT 0,
  used_codes integer NOT NULL DEFAULT 0,
  is_active boolean NOT NULL DEFAULT true,
  dispatch_status text NOT NULL DEFAULT 'pending' CHECK (dispatch_status IN ('pending', 'dispatching', 'completed', 'failed')),
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_coupon_campaigns_seller ON coupon_campaigns(seller_id);
CREATE INDEX IF NOT EXISTS idx_coupon_campaigns_status ON coupon_campaigns(dispatch_status);

-- 2. coupon_codes (codigos individuais)
CREATE TABLE IF NOT EXISTS coupon_codes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  campaign_id uuid NOT NULL REFERENCES coupon_campaigns(id) ON DELETE CASCADE,
  code text NOT NULL UNIQUE,
  customer_id uuid NOT NULL,
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'sent', 'used', 'expired')),
  email_sent_at timestamptz,
  used_at timestamptz,
  order_id uuid,
  discount_amount numeric,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_coupon_codes_campaign_status ON coupon_codes(campaign_id, status);
CREATE INDEX IF NOT EXISTS idx_coupon_codes_customer_status ON coupon_codes(customer_id, status);

-- 3. campaign_usage (registro de uso para metricas)
CREATE TABLE IF NOT EXISTS campaign_usage (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  coupon_code_id uuid NOT NULL REFERENCES coupon_codes(id) ON DELETE CASCADE,
  campaign_id uuid NOT NULL REFERENCES coupon_campaigns(id) ON DELETE CASCADE,
  order_id uuid NOT NULL,
  user_id uuid NOT NULL,
  original_amount numeric NOT NULL DEFAULT 0,
  discount_amount numeric NOT NULL DEFAULT 0,
  final_amount numeric NOT NULL DEFAULT 0,
  used_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_campaign_usage_campaign ON campaign_usage(campaign_id);

-- 4. coupon_email_log (anti-spam: max 1 email/30 dias por cliente)
CREATE TABLE IF NOT EXISTS coupon_email_log (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  customer_id uuid NOT NULL,
  campaign_id uuid NOT NULL REFERENCES coupon_campaigns(id) ON DELETE CASCADE,
  seller_id uuid NOT NULL REFERENCES seller_profiles(id) ON DELETE CASCADE,
  sent_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_coupon_email_log_customer ON coupon_email_log(customer_id, sent_at DESC);

-- 5. Trigger: incrementar used_codes ao usar codigo
CREATE OR REPLACE FUNCTION increment_campaign_used_codes()
RETURNS TRIGGER AS $$
BEGIN
  IF NEW.status = 'used' AND (OLD.status IS NULL OR OLD.status != 'used') THEN
    UPDATE coupon_campaigns SET used_codes = used_codes + 1 WHERE id = NEW.campaign_id;
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

DROP TRIGGER IF EXISTS trg_coupon_code_used ON coupon_codes;
CREATE TRIGGER trg_coupon_code_used
  AFTER UPDATE ON coupon_codes
  FOR EACH ROW EXECUTE FUNCTION increment_campaign_used_codes();

-- 6. RLS
ALTER TABLE coupon_campaigns ENABLE ROW LEVEL SECURITY;
ALTER TABLE coupon_codes ENABLE ROW LEVEL SECURITY;
ALTER TABLE campaign_usage ENABLE ROW LEVEL SECURITY;
ALTER TABLE coupon_email_log ENABLE ROW LEVEL SECURITY;

-- coupon_campaigns: seller reads/creates/updates own
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE tablename = 'coupon_campaigns' AND policyname = 'seller_read_own_campaigns') THEN
    EXECUTE $policy$
      CREATE POLICY "seller_read_own_campaigns" ON coupon_campaigns
        FOR SELECT TO authenticated
        USING (seller_id = (SELECT id FROM seller_profiles WHERE user_id = auth.uid()));
    $policy$;
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE tablename = 'coupon_campaigns' AND policyname = 'seller_create_own_campaigns') THEN
    EXECUTE $policy$
      CREATE POLICY "seller_create_own_campaigns" ON coupon_campaigns
        FOR INSERT TO authenticated
        WITH CHECK (seller_id = (SELECT id FROM seller_profiles WHERE user_id = auth.uid()));
    $policy$;
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE tablename = 'coupon_campaigns' AND policyname = 'seller_update_own_campaigns') THEN
    EXECUTE $policy$
      CREATE POLICY "seller_update_own_campaigns" ON coupon_campaigns
        FOR UPDATE TO authenticated
        USING (seller_id = (SELECT id FROM seller_profiles WHERE user_id = auth.uid()));
    $policy$;
  END IF;
END $$;

-- coupon_codes: seller reads own (via campaign join), buyer reads own code
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE tablename = 'coupon_codes' AND policyname = 'seller_read_own_codes') THEN
    EXECUTE $policy$
      CREATE POLICY "seller_read_own_codes" ON coupon_codes
        FOR SELECT TO authenticated
        USING (campaign_id IN (
          SELECT id FROM coupon_campaigns WHERE seller_id = (SELECT id FROM seller_profiles WHERE user_id = auth.uid())
        ));
    $policy$;
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE tablename = 'coupon_codes' AND policyname = 'buyer_read_own_code') THEN
    EXECUTE $policy$
      CREATE POLICY "buyer_read_own_code" ON coupon_codes
        FOR SELECT TO authenticated
        USING (customer_id = auth.uid());
    $policy$;
  END IF;
END $$;

-- campaign_usage: seller reads own
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE tablename = 'campaign_usage' AND policyname = 'seller_read_own_usage') THEN
    EXECUTE $policy$
      CREATE POLICY "seller_read_own_usage" ON campaign_usage
        FOR SELECT TO authenticated
        USING (campaign_id IN (
          SELECT id FROM coupon_campaigns WHERE seller_id = (SELECT id FROM seller_profiles WHERE user_id = auth.uid())
        ));
    $policy$;
  END IF;
END $$;

-- coupon_email_log: no public access (service_role only via edge functions)
-- RLS enabled with no policies = anon/authenticated blocked
```

- [ ] **Step 2: Apply migration locally**

Run: `npx supabase db push` or apply via Supabase dashboard.
Expected: All 4 tables created, indices built, trigger active, RLS enabled.

- [ ] **Step 3: Commit**

```bash
git add supabase/migrations/20260401000001_coupon_campaigns.sql
git commit -m "feat(db): add coupon_campaigns, coupon_codes, campaign_usage, coupon_email_log tables"
```

---

## Task 2: Shared Types

**Files:**
- Create: `src/types/campaign.ts`

- [ ] **Step 1: Create the types file**

```typescript
// Shared types for coupon campaigns

export interface CouponCampaign {
  id: string;
  seller_id: string;
  code_prefix: string;
  discount_type: 'percentage' | 'fixed' | 'free_shipping';
  discount_value: number;
  min_purchase_amount: number | null;
  max_discount_amount: number | null;
  valid_from: string;
  valid_until: string;
  source_type: 'insight' | 'segment' | 'manual';
  source_key: string | null;
  target_segment_keys: string[];
  total_codes: number;
  used_codes: number;
  is_active: boolean;
  dispatch_status: 'pending' | 'dispatching' | 'completed' | 'failed';
  created_at: string;
}

export interface CouponCode {
  id: string;
  campaign_id: string;
  code: string;
  customer_id: string;
  status: 'pending' | 'sent' | 'used' | 'expired';
  email_sent_at: string | null;
  used_at: string | null;
  order_id: string | null;
  discount_amount: number | null;
  created_at: string;
}

export interface CampaignUsageRow {
  coupon_code_id: string;
  campaign_id: string;
  order_id: string;
  user_id: string;
  original_amount: number;
  discount_amount: number;
  final_amount: number;
  used_at: string;
}

/** Data passed to the campaign creation modal */
export interface CampaignPreset {
  sourceType: 'insight' | 'segment';
  sourceKey: string;
  codePrefixSuggestion: string;
  discountType: 'percentage' | 'fixed' | 'free_shipping';
  discountValue: number;
  validityDays: number;
  targetSegmentKeys: string[];
}

/** Return from prepare-campaign edge function */
export interface PrepareCampaignResult {
  totalSegment: number;
  eligible: number;
  excluded: number;
}

/** Return from dispatch-campaign-emails edge function */
export interface DispatchResult {
  sent: number;
  failed: number;
  remaining: number;
}

/** Campaign with aggregated metrics for display */
export interface CampaignWithMetrics extends CouponCampaign {
  revenue: number;
  totalDiscount: number;
  roi: number;
}
```

- [ ] **Step 2: Commit**

```bash
git add src/types/campaign.ts
git commit -m "feat(types): add campaign shared types"
```

---

## Task 3: Campaign Presets in Dashboard Constants

**Files:**
- Modify: `src/hooks/dashboard/constants.ts`

- [ ] **Step 1: Add preset map to constants**

At the end of `src/hooks/dashboard/constants.ts`, add:

```typescript
import type { CampaignPreset } from '../../types/campaign';

// ─── Campaign Presets ──────────────────────────────────────────────

/** Presets for campaign creation from customer segments */
export const SEGMENT_CAMPAIGN_PRESETS: Record<string, Omit<CampaignPreset, 'sourceType' | 'sourceKey' | 'targetSegmentKeys'>> = {
  recent_new:          { codePrefixSuggestion: 'BEMVINDA',    discountType: 'percentage',    discountValue: 10, validityDays: 15 },
  recent_recurring:    { codePrefixSuggestion: 'FRETE',       discountType: 'free_shipping', discountValue: 0,  validityDays: 20 },
  recent_loyal:        { codePrefixSuggestion: 'VIP',         discountType: 'percentage',    discountValue: 10, validityDays: 30 },
  distant_new:         { codePrefixSuggestion: 'VOLTAAQUI',   discountType: 'percentage',    discountValue: 10, validityDays: 20 },
  distant_recurring:   { codePrefixSuggestion: 'SENTIMOS',    discountType: 'percentage',    discountValue: 15, validityDays: 30 },
  distant_loyal:       { codePrefixSuggestion: 'SENTIMOS',    discountType: 'percentage',    discountValue: 15, validityDays: 30 },
  very_distant_new:    { codePrefixSuggestion: 'VOLTA',       discountType: 'percentage',    discountValue: 20, validityDays: 30 },
  very_distant_recurring: { codePrefixSuggestion: 'VOLTA',    discountType: 'percentage',    discountValue: 20, validityDays: 30 },
  very_distant_loyal:  { codePrefixSuggestion: 'VOLTA',       discountType: 'percentage',    discountValue: 20, validityDays: 30 },
};

/** Presets for campaign creation from insights */
export const INSIGHT_CAMPAIGN_PRESETS: Record<string, Omit<CampaignPreset, 'sourceType' | 'sourceKey'>> = {
  at_risk_growing: {
    codePrefixSuggestion: 'VOLTACLIENTE',
    discountType: 'percentage',
    discountValue: 15,
    validityDays: 30,
    targetSegmentKeys: ['distant_loyal', 'distant_recurring'],
  },
  high_cart_abandonment: {
    codePrefixSuggestion: 'CARRINHO',
    discountType: 'percentage',
    discountValue: 10,
    validityDays: 15,
    targetSegmentKeys: [],
  },
  product_low_conversion: {
    codePrefixSuggestion: 'PROMO',
    discountType: 'percentage',
    discountValue: 10,
    validityDays: 15,
    targetSegmentKeys: [],
  },
};
```

- [ ] **Step 2: Commit**

```bash
git add src/hooks/dashboard/constants.ts
git commit -m "feat(dashboard): add campaign preset maps for segments and insights"
```

---

## Task 4: Email Template (Edge Function shared + Frontend copy)

**Files:**
- Create: `supabase/functions/_shared/email/templates/buyer-segment-coupon.ts`
- Create: `src/utils/email/templates/buyer-segment-coupon.ts`
- Modify: `src/utils/email/templates.ts`

- [ ] **Step 1: Create the edge function template**

```typescript
// supabase/functions/_shared/email/templates/buyer-segment-coupon.ts

import { wrapEmailLayout, buildCtaButton } from '../layout.ts';
import { escapeHtml, sanitizeUrl } from '../escape-html.ts';
import type { EmailTemplate } from '../layout.ts';

export interface BuyerSegmentCouponData {
  nome_cliente: string;
  nome_marca: string;
  codigo_cupom: string;
  desconto_texto: string;       // ex: "15% de desconto" ou "Frete grátis"
  condicoes_texto: string;      // ex: "Válido até 01/05/2026. Compra mínima: R$ 100"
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

export function buyerSegmentCouponTemplate(data: BuyerSegmentCouponData): EmailTemplate {
  const {
    nome_cliente,
    nome_marca,
    codigo_cupom,
    desconto_texto,
    condicoes_texto,
    mensagem_tipo,
    loja_url,
  } = data;

  const msg = MENSAGENS[mensagem_tipo] || MENSAGENS.geral;
  const url = sanitizeUrl(loja_url);
  const safeName = escapeHtml(nome_cliente);
  const safeMarca = escapeHtml(nome_marca);
  const safeCodigo = escapeHtml(codigo_cupom);
  const safeDesconto = escapeHtml(desconto_texto);
  const safeCondicoes = escapeHtml(condicoes_texto);

  const contentHtml = `
    <p style="font-size:20px;font-weight:700;color:#1a1a1a;margin:0 0 12px;">${safeName}, ${escapeHtml(msg.titulo(nome_marca).replace(nome_marca, ''))}<strong>${safeMarca}</strong></p>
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
    ${buildCtaButton('Usar meu cupom', url, '#e6a57e')}
  `;

  const subject = msg.titulo(nome_marca);

  const html = wrapEmailLayout({
    title: subject,
    preheader: `${safeDesconto} esperando por você na ${safeMarca}`,
    categoryTag: 'Oferta Exclusiva',
    contentHtml,
    footerContext: 'buyer',
    isMarketing: true,
  });

  const text = `${nome_cliente}, ${msg.titulo(nome_marca)}

${msg.corpo}

Seu cupom: ${codigo_cupom}
${desconto_texto}
${condicoes_texto}

Usar cupom: ${url}`;

  return { subject, html, text };
}
```

- [ ] **Step 2: Create the frontend copy**

Create `src/utils/email/templates/buyer-segment-coupon.ts` with identical content but adjusted imports:

```typescript
// src/utils/email/templates/buyer-segment-coupon.ts

import { wrapEmailLayout, buildCtaButton } from '../layout';
import { escapeHtml, sanitizeUrl } from '../escape-html';
import type { EmailTemplate } from '../layout';

// ... rest of file identical to edge function version
// (copy full content from step 1, only changing import paths from .ts to no extension)
```

- [ ] **Step 3: Add to barrel export**

In `src/utils/email/templates.ts`, add import and export:

```typescript
import { buyerSegmentCouponTemplate } from './templates/buyer-segment-coupon';

// In the templates object, add:
  buyer_segment_coupon: buyerSegmentCouponTemplate,
```

- [ ] **Step 4: Commit**

```bash
git add supabase/functions/_shared/email/templates/buyer-segment-coupon.ts
git add src/utils/email/templates/buyer-segment-coupon.ts
git add src/utils/email/templates.ts
git commit -m "feat(email): add buyer-segment-coupon template for campaign emails"
```

---

## Task 5: Edge Function — prepare-campaign

**Files:**
- Create: `supabase/functions/prepare-campaign/index.ts`

- [ ] **Step 1: Create the edge function**

```typescript
// supabase/functions/prepare-campaign/index.ts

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

/** Generate a random 4-char alphanumeric suffix */
function randomSuffix(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; // no O/0/1/I to avoid confusion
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

    // Generate all codes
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

      const { error: insertErr } = await supabase
        .from('coupon_codes')
        .insert(rows);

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
```

- [ ] **Step 2: Commit**

```bash
git add supabase/functions/prepare-campaign/index.ts
git commit -m "feat(edge): add prepare-campaign function for server-side segment resolution"
```

---

## Task 6: Edge Function — dispatch-campaign-emails

**Files:**
- Create: `supabase/functions/dispatch-campaign-emails/index.ts`

- [ ] **Step 1: Create the edge function**

```typescript
// supabase/functions/dispatch-campaign-emails/index.ts

import 'jsr:@supabase/functions-js/edge-runtime.d.ts';
import { buyerSegmentCouponTemplate } from '../_shared/email/templates/buyer-segment-coupon.ts';

const SUPABASE_URL = Deno.env.get('SUPABASE_URL')!;
const SUPABASE_SERVICE_ROLE_KEY = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;

const BATCH_SIZE = 10;

function getCorsHeaders() {
  return {
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
    'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
    'Content-Type': 'application/json',
  };
}

/** Map source_type + segment keys to message type */
function getMensagemTipo(sourceType: string, segmentKeys: string[]): 'reengajamento' | 'boas_vindas' | 'fidelidade' | 'geral' {
  if (segmentKeys.some((k) => k.startsWith('distant') || k.startsWith('very_distant'))) return 'reengajamento';
  if (segmentKeys.some((k) => k === 'recent_new')) return 'boas_vindas';
  if (segmentKeys.some((k) => k.includes('loyal') || k.includes('recurring'))) return 'fidelidade';
  return 'geral';
}

/** Format discount text in pt-BR */
function formatDescontoTexto(discountType: string, discountValue: number): string {
  if (discountType === 'free_shipping') return 'Frete grátis';
  if (discountType === 'percentage') return `${discountValue}% de desconto`;
  return `R$ ${discountValue.toFixed(2).replace('.', ',')} de desconto`;
}

/** Format conditions text */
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

    // 1. Fetch campaign
    const { data: campaign, error: campaignErr } = await supabase
      .from('coupon_campaigns')
      .select('*')
      .eq('id', campaign_id)
      .single();

    if (campaignErr || !campaign) {
      return new Response(JSON.stringify({ success: false, error: 'Campaign not found' }), { status: 404, headers: getCorsHeaders() });
    }

    // 2. Fetch seller brand name
    const { data: sellerProfile } = await supabase
      .from('seller_profiles')
      .select('brand_name, user_id')
      .eq('id', campaign.seller_id)
      .single();

    const brandName = sellerProfile?.brand_name || 'Loja';

    // 3. Fetch pending codes (batch)
    const { data: pendingCodes, error: codesErr } = await supabase
      .from('coupon_codes')
      .select('id, code, customer_id')
      .eq('campaign_id', campaign_id)
      .eq('status', 'pending')
      .limit(BATCH_SIZE);

    if (codesErr) {
      return new Response(JSON.stringify({ success: false, error: 'Failed to fetch codes' }), { status: 500, headers: getCorsHeaders() });
    }

    // 4. If no pending codes, mark campaign completed
    if (!pendingCodes || pendingCodes.length === 0) {
      await supabase
        .from('coupon_campaigns')
        .update({ dispatch_status: 'completed' })
        .eq('id', campaign_id);

      return new Response(JSON.stringify({ success: true, sent: 0, failed: 0, remaining: 0 }), { status: 200, headers: getCorsHeaders() });
    }

    // 5. Update campaign to dispatching
    await supabase
      .from('coupon_campaigns')
      .update({ dispatch_status: 'dispatching' })
      .eq('id', campaign_id);

    // 6. Process batch
    const descontoTexto = formatDescontoTexto(campaign.discount_type, campaign.discount_value);
    const condicoesTexto = formatCondicoes(campaign.valid_until, campaign.min_purchase_amount);
    const mensagemTipo = getMensagemTipo(campaign.source_type, campaign.target_segment_keys || []);
    const lojaUrl = `https://www.modifybr.com.br/loja/${sellerProfile?.user_id || ''}`;

    let sent = 0;
    let failed = 0;

    for (const codeRow of pendingCodes) {
      try {
        // Fetch customer email
        const { data: { user }, error: userErr } = await supabase.auth.admin.getUserById(codeRow.customer_id);

        if (userErr || !user?.email) {
          console.error(`[dispatch] no email for ${codeRow.customer_id}:`, userErr);
          failed++;
          continue;
        }

        const nomeCliente = (user.user_metadata as { name?: string })?.name || user.email.split('@')[0] || 'Cliente';

        // Render template
        const email = buyerSegmentCouponTemplate({
          nome_cliente: nomeCliente,
          nome_marca: brandName,
          codigo_cupom: codeRow.code,
          desconto_texto: descontoTexto,
          condicoes_texto: condicoesTexto,
          mensagem_tipo: mensagemTipo,
          loja_url: lojaUrl,
        });

        // Send email
        const { error: emailErr } = await supabase.functions.invoke('send-email', {
          body: { to: user.email, subject: email.subject, html: email.html, text: email.text },
        });

        if (emailErr) {
          console.error(`[dispatch] send failed for ${codeRow.code}:`, emailErr);
          failed++;
          continue;
        }

        // Mark as sent
        const now = new Date().toISOString();
        await supabase
          .from('coupon_codes')
          .update({ status: 'sent', email_sent_at: now })
          .eq('id', codeRow.id);

        // Record in email log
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

    // 7. Check remaining and self-invoke if needed
    const { count: remaining } = await supabase
      .from('coupon_codes')
      .select('id', { count: 'exact', head: true })
      .eq('campaign_id', campaign_id)
      .eq('status', 'pending');

    if (remaining && remaining > 0) {
      // Self-invoke for next batch
      supabase.functions.invoke('dispatch-campaign-emails', {
        body: { campaign_id },
      }).catch((err: unknown) => {
        console.error('[dispatch] self-invoke failed:', err);
      });
    } else {
      // All done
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
```

- [ ] **Step 2: Commit**

```bash
git add supabase/functions/dispatch-campaign-emails/index.ts
git commit -m "feat(edge): add dispatch-campaign-emails function with batch processing"
```

---

## Task 7: Seller Campaigns Hook

**Files:**
- Create: `src/hooks/seller/use-seller-campaigns.ts`

- [ ] **Step 1: Create the hook**

```typescript
// src/hooks/seller/use-seller-campaigns.ts

import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@lib/supabase';
import { useAuthSupabase } from '@hooks/useAuthSupabase';
import type {
  CouponCampaign,
  CouponCode,
  CampaignWithMetrics,
  PrepareCampaignResult,
  DispatchResult,
} from '../../types/campaign';

interface CreateCampaignInput {
  code_prefix: string;
  discount_type: 'percentage' | 'fixed' | 'free_shipping';
  discount_value: number;
  min_purchase_amount: number | null;
  max_discount_amount: number | null;
  valid_until: string;
  source_type: 'insight' | 'segment' | 'manual';
  source_key: string | null;
  target_segment_keys: string[];
}

export function useSellerCampaigns() {
  const { user } = useAuthSupabase();
  const queryClient = useQueryClient();

  // Fetch seller profile id
  const { data: sellerProfileId } = useQuery({
    queryKey: ['seller-profile-id', user?.id],
    queryFn: async () => {
      if (!user?.id) return null;
      const { data } = await supabase
        .from('seller_profiles')
        .select('id')
        .eq('user_id', user.id)
        .single();
      return data?.id ?? null;
    },
    enabled: !!user?.id,
  });

  // Fetch campaigns with metrics
  const campaignsQuery = useQuery({
    queryKey: ['seller-campaigns', sellerProfileId],
    queryFn: async (): Promise<CampaignWithMetrics[]> => {
      if (!sellerProfileId) return [];

      const { data: campaigns, error } = await supabase
        .from('coupon_campaigns')
        .select('*')
        .eq('seller_id', sellerProfileId)
        .order('created_at', { ascending: false });

      if (error) throw error;
      if (!campaigns || campaigns.length === 0) return [];

      // Fetch usage metrics in batch
      const campaignIds = campaigns.map((c: CouponCampaign) => c.id);
      const { data: usage } = await supabase
        .from('campaign_usage')
        .select('campaign_id, original_amount, discount_amount')
        .in('campaign_id', campaignIds);

      // Aggregate per campaign
      const metrics: Record<string, { revenue: number; totalDiscount: number }> = {};
      (usage || []).forEach((u: { campaign_id: string; original_amount: number; discount_amount: number }) => {
        if (!metrics[u.campaign_id]) metrics[u.campaign_id] = { revenue: 0, totalDiscount: 0 };
        metrics[u.campaign_id].revenue += Number(u.original_amount) || 0;
        metrics[u.campaign_id].totalDiscount += Number(u.discount_amount) || 0;
      });

      return campaigns.map((c: CouponCampaign) => {
        const m = metrics[c.id] || { revenue: 0, totalDiscount: 0 };
        return {
          ...c,
          revenue: m.revenue,
          totalDiscount: m.totalDiscount,
          roi: m.totalDiscount > 0 ? (m.revenue - m.totalDiscount) / m.totalDiscount : 0,
        };
      });
    },
    enabled: !!sellerProfileId,
  });

  // Fetch codes for a specific campaign
  const useCampaignCodes = (campaignId: string | null) =>
    useQuery({
      queryKey: ['campaign-codes', campaignId],
      queryFn: async (): Promise<CouponCode[]> => {
        if (!campaignId) return [];
        const { data, error } = await supabase
          .from('coupon_codes')
          .select('*')
          .eq('campaign_id', campaignId)
          .order('created_at', { ascending: false });
        if (error) throw error;
        return data || [];
      },
      enabled: !!campaignId,
    });

  // Create campaign
  const createMutation = useMutation({
    mutationFn: async (input: CreateCampaignInput): Promise<CouponCampaign> => {
      if (!sellerProfileId) throw new Error('No seller profile');

      const { data, error } = await supabase
        .from('coupon_campaigns')
        .insert({
          seller_id: sellerProfileId,
          code_prefix: input.code_prefix.toUpperCase(),
          discount_type: input.discount_type,
          discount_value: input.discount_value,
          min_purchase_amount: input.min_purchase_amount,
          max_discount_amount: input.max_discount_amount,
          valid_from: new Date().toISOString(),
          valid_until: input.valid_until,
          source_type: input.source_type,
          source_key: input.source_key,
          target_segment_keys: input.target_segment_keys,
          dispatch_status: 'pending',
        })
        .select()
        .single();

      if (error) throw error;
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['seller-campaigns'] });
    },
  });

  // Prepare campaign (call edge function)
  const prepareMutation = useMutation({
    mutationFn: async (campaignId: string): Promise<PrepareCampaignResult> => {
      const { data, error } = await supabase.functions.invoke('prepare-campaign', {
        body: { campaign_id: campaignId },
      });
      if (error) throw error;
      if (!data?.success) throw new Error(data?.error || 'Failed to prepare campaign');
      return { totalSegment: data.totalSegment, eligible: data.eligible, excluded: data.excluded };
    },
  });

  // Dispatch emails (call edge function)
  const dispatchMutation = useMutation({
    mutationFn: async (campaignId: string): Promise<DispatchResult> => {
      const { data, error } = await supabase.functions.invoke('dispatch-campaign-emails', {
        body: { campaign_id: campaignId },
      });
      if (error) throw error;
      if (!data?.success) throw new Error(data?.error || 'Failed to dispatch');
      return { sent: data.sent, failed: data.failed, remaining: data.remaining };
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['seller-campaigns'] });
    },
  });

  return {
    campaigns: campaignsQuery.data || [],
    isLoading: campaignsQuery.isLoading,
    isError: campaignsQuery.isError,
    useCampaignCodes,
    createCampaign: createMutation.mutateAsync,
    isCreating: createMutation.isPending,
    prepareCampaign: prepareMutation.mutateAsync,
    isPreparing: prepareMutation.isPending,
    dispatchCampaign: dispatchMutation.mutateAsync,
    isDispatching: dispatchMutation.isPending,
  };
}
```

- [ ] **Step 2: Commit**

```bash
git add src/hooks/seller/use-seller-campaigns.ts
git commit -m "feat(hooks): add use-seller-campaigns hook with CRUD and edge function calls"
```

---

## Task 8: Checkout Validation Extension

**Files:**
- Modify: `src/hooks/checkout/useValidateCoupon.ts`
- Modify: `src/hooks/checkout/useCreateOrder.ts`

- [ ] **Step 1: Extend the return type in useValidateCoupon.ts**

In `src/hooks/checkout/useValidateCoupon.ts`, update the interface (lines 6-10):

```typescript
export interface CouponValidationResult {
  couponId: string;
  discountAmount: number;
  subsidyType: 'seller' | 'platform';
  source: 'coupon' | 'campaign';
  campaignId?: string;
  couponCodeId?: string;
}
```

- [ ] **Step 2: Add campaign code validation after the main coupon lookup**

After the existing coupon lookup (lines 22-27), add the campaign fallback. Find the line:

```typescript
if (error || !coupon) throw new Error('Cupom inválido ou não encontrado');
```

Replace with:

```typescript
if (error || !coupon) {
  // Fallback: check coupon_codes (campaign codes)
  const campaignResult = await validateCampaignCode(code.toUpperCase(), cartItems, user?.id);
  if (campaignResult) return campaignResult;
  throw new Error('Cupom inválido ou não encontrado');
}
```

And add this function inside the hook, before the `validateCoupon` callback:

```typescript
async function validateCampaignCode(
  code: string,
  cartItems: CartItem[],
  userId: string | undefined,
): Promise<CouponValidationResult | null> {
  if (!userId) return null;

  // 1. Find the code
  const { data: codeRow, error: codeErr } = await supabase
    .from('coupon_codes')
    .select('id, campaign_id, customer_id, status')
    .eq('code', code)
    .maybeSingle();

  if (codeErr || !codeRow) return null;

  // 2. Validate status
  if (codeRow.status !== 'sent') {
    if (codeRow.status === 'used') throw new Error('Este cupom já foi utilizado');
    if (codeRow.status === 'expired') throw new Error('Este cupom expirou');
    return null; // pending = not yet dispatched
  }

  // 3. Validate customer ownership
  if (codeRow.customer_id !== userId) {
    throw new Error('Este cupom é exclusivo para outro cliente');
  }

  // 4. Fetch parent campaign
  const { data: campaign, error: campaignErr } = await supabase
    .from('coupon_campaigns')
    .select('*')
    .eq('id', codeRow.campaign_id)
    .eq('is_active', true)
    .single();

  if (campaignErr || !campaign) throw new Error('Campanha inativa ou não encontrada');

  // 5. Validate dates
  const now = new Date();
  if (campaign.valid_from && new Date(campaign.valid_from) > now) {
    throw new Error('Este cupom ainda não está válido');
  }
  if (campaign.valid_until && new Date(campaign.valid_until) < now) {
    throw new Error('Este cupom expirou');
  }

  // 6. Filter cart items by seller
  const productIds = cartItems.map((item) => item.productId);
  const { data: products } = await supabase
    .from('products')
    .select('id, seller_id')
    .in('id', productIds);

  const eligibleItems = cartItems.filter((item) =>
    (products || []).some((p) => p.id === item.productId && p.seller_id === campaign.seller_id),
  );

  if (eligibleItems.length === 0) {
    throw new Error('Nenhum item do carrinho é desta loja');
  }

  // 7. Calculate eligible subtotal
  const eligibleSubtotal = eligibleItems.reduce((sum, item) => sum + item.price * item.quantity, 0);

  // 8. Validate minimum purchase
  if (campaign.min_purchase_amount && eligibleSubtotal < campaign.min_purchase_amount) {
    throw new Error(`Compra mínima de R$ ${Number(campaign.min_purchase_amount).toFixed(2).replace('.', ',')} para este cupom`);
  }

  // 9. Calculate discount
  let discountAmount: number;
  if (campaign.discount_type === 'percentage') {
    discountAmount = eligibleSubtotal * (campaign.discount_value / 100);
  } else if (campaign.discount_type === 'free_shipping') {
    discountAmount = 0; // free shipping handled separately
  } else {
    discountAmount = Number(campaign.discount_value);
  }

  if (campaign.max_discount_amount) {
    discountAmount = Math.min(discountAmount, Number(campaign.max_discount_amount));
  }
  discountAmount = Math.min(discountAmount, eligibleSubtotal);
  discountAmount = Math.round(discountAmount * 100) / 100;

  return {
    couponId: campaign.id,
    discountAmount,
    subsidyType: 'seller',
    source: 'campaign',
    campaignId: campaign.id,
    couponCodeId: codeRow.id,
  };
}
```

Also update the existing return statement (line 155) to include source:

```typescript
return { couponId: coupon.id, discountAmount, subsidyType, source: 'coupon' as const };
```

- [ ] **Step 3: Extend useCreateOrder.ts for campaign usage**

In `src/hooks/checkout/useCreateOrder.ts`, find the coupon usage section (lines 257-294). After the existing `coupon_usage` insert block, add the campaign path:

```typescript
// 6. Aplicar cupom (se houver)
if (data.couponCode && data.discountAmount > 0) {
  console.log('🎟️ Aplicando cupom...');

  if (data.couponSource === 'campaign' && data.couponCodeId && data.campaignId) {
    // Campaign code path
    await supabase
      .from('coupon_codes')
      .update({
        status: 'used',
        used_at: new Date().toISOString(),
        order_id: order.id,
        discount_amount: data.discountAmount,
      })
      .eq('id', data.couponCodeId);

    await supabase
      .from('campaign_usage')
      .insert({
        coupon_code_id: data.couponCodeId,
        campaign_id: data.campaignId,
        order_id: order.id,
        user_id: user.id,
        original_amount: data.subtotal,
        discount_amount: data.discountAmount,
        final_amount: data.subtotal - data.discountAmount,
        used_at: new Date().toISOString(),
      });
  } else {
    // Existing manual coupon path (unchanged)
    const { data: coupon, error: couponFetchError } = await supabase
      .from('coupons')
      .select('id')
      .eq('code', data.couponCode)
      .eq('is_active', true)
      .maybeSingle();

    if (!couponFetchError && coupon) {
      await supabase
        .from('coupon_usage')
        .insert({
          coupon_id: coupon.id,
          order_id: order.id,
          user_id: user.id,
          original_amount: data.subtotal,
          discount_amount: data.discountAmount,
          final_amount: data.subtotal - data.discountAmount,
          status: 'pending',
          used_at: new Date().toISOString(),
        });
    }
  }
}
```

Also update the CreateOrderData interface to include the new fields:

```typescript
couponSource?: 'coupon' | 'campaign' | null;
campaignId?: string | null;
couponCodeId?: string | null;
```

- [ ] **Step 4: Commit**

```bash
git add src/hooks/checkout/useValidateCoupon.ts src/hooks/checkout/useCreateOrder.ts
git commit -m "feat(checkout): add campaign code validation and usage recording"
```

---

## Task 9: Campaign Modal Component

**Files:**
- Create: `src/components/seller/CampaignModal.tsx`
- Create: `src/components/seller/CampaignModal.module.css`

- [ ] **Step 1: Create the modal component**

```typescript
// src/components/seller/CampaignModal.tsx

import { useState, useEffect } from 'react';
import { FiX, FiSend, FiCheck, FiLoader } from 'react-icons/fi';
import type { CampaignPreset, PrepareCampaignResult } from '../../types/campaign';
import { useSellerCampaigns } from '@hooks/seller/use-seller-campaigns';
import styles from './CampaignModal.module.css';

interface CampaignModalProps {
  open: boolean;
  preset: CampaignPreset | null;
  onClose: () => void;
}

type Step = 'form' | 'prepared' | 'dispatching' | 'done';

export function CampaignModal({ open, preset, onClose }: CampaignModalProps) {
  const { createCampaign, isCreating, prepareCampaign, isPreparing, dispatchCampaign, isDispatching } = useSellerCampaigns();

  const [step, setStep] = useState<Step>('form');
  const [campaignId, setCampaignId] = useState<string | null>(null);
  const [prepareResult, setPrepareResult] = useState<PrepareCampaignResult | null>(null);
  const [error, setError] = useState<string | null>(null);

  // Form state
  const [codePrefix, setCodePrefix] = useState('');
  const [discountType, setDiscountType] = useState<'percentage' | 'fixed' | 'free_shipping'>('percentage');
  const [discountValue, setDiscountValue] = useState('');
  const [minPurchase, setMinPurchase] = useState('');
  const [maxDiscount, setMaxDiscount] = useState('');
  const [validityDays, setValidityDays] = useState('30');

  // Reset form when preset changes
  useEffect(() => {
    if (preset && open) {
      setCodePrefix(preset.codePrefixSuggestion);
      setDiscountType(preset.discountType);
      setDiscountValue(preset.discountType === 'free_shipping' ? '0' : String(preset.discountValue));
      setMinPurchase('');
      setMaxDiscount('');
      setValidityDays(String(preset.validityDays));
      setStep('form');
      setCampaignId(null);
      setPrepareResult(null);
      setError(null);
    }
  }, [preset, open]);

  if (!open || !preset) return null;

  const handleCreate = async () => {
    setError(null);
    try {
      const validUntil = new Date();
      validUntil.setDate(validUntil.getDate() + Number(validityDays));

      const campaign = await createCampaign({
        code_prefix: codePrefix,
        discount_type: discountType,
        discount_value: discountType === 'free_shipping' ? 0 : Number(discountValue),
        min_purchase_amount: minPurchase ? Number(minPurchase) : null,
        max_discount_amount: maxDiscount ? Number(maxDiscount) : null,
        valid_until: validUntil.toISOString(),
        source_type: preset.sourceType,
        source_key: preset.sourceKey,
        target_segment_keys: preset.targetSegmentKeys,
      });

      setCampaignId(campaign.id);

      const result = await prepareCampaign(campaign.id);
      setPrepareResult(result);
      setStep('prepared');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erro ao criar campanha');
    }
  };

  const handleDispatch = async () => {
    if (!campaignId) return;
    setError(null);
    try {
      setStep('dispatching');
      await dispatchCampaign(campaignId);
      setStep('done');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erro ao enviar emails');
      setStep('prepared'); // allow retry
    }
  };

  const descontoLabel = discountType === 'free_shipping'
    ? 'Frete grátis'
    : discountType === 'percentage'
      ? `${discountValue}% de desconto`
      : `R$ ${discountValue} de desconto`;

  return (
    <div className={styles.overlay} onClick={onClose}>
      <div className={styles.modal} onClick={(e) => e.stopPropagation()}>
        <button className={styles.closeBtn} onClick={onClose} type="button">
          <FiX size={20} />
        </button>

        <h2 className={styles.title}>
          {step === 'form' && 'Criar Campanha de Cupom'}
          {step === 'prepared' && 'Campanha Pronta'}
          {step === 'dispatching' && 'Enviando...'}
          {step === 'done' && 'Campanha Enviada!'}
        </h2>

        {error && <p className={styles.error}>{error}</p>}

        {step === 'form' && (
          <div className={styles.form}>
            <label className={styles.label}>
              Prefixo do código
              <input
                className={styles.input}
                value={codePrefix}
                onChange={(e) => setCodePrefix(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, ''))}
                placeholder="VOLTACLIENTE"
                maxLength={20}
              />
              <span className={styles.hint}>Exemplo: {codePrefix}-A7K2</span>
            </label>

            <label className={styles.label}>
              Tipo de desconto
              <select className={styles.select} value={discountType} onChange={(e) => setDiscountType(e.target.value as typeof discountType)}>
                <option value="percentage">Porcentagem (%)</option>
                <option value="fixed">Valor fixo (R$)</option>
                <option value="free_shipping">Frete grátis</option>
              </select>
            </label>

            {discountType !== 'free_shipping' && (
              <label className={styles.label}>
                Valor do desconto
                <input className={styles.input} type="number" value={discountValue} onChange={(e) => setDiscountValue(e.target.value)} min="1" />
              </label>
            )}

            <div className={styles.row}>
              <label className={styles.label}>
                Compra mínima (opcional)
                <input className={styles.input} type="number" value={minPurchase} onChange={(e) => setMinPurchase(e.target.value)} placeholder="R$" />
              </label>
              <label className={styles.label}>
                Desconto máximo (opcional)
                <input className={styles.input} type="number" value={maxDiscount} onChange={(e) => setMaxDiscount(e.target.value)} placeholder="R$" />
              </label>
            </div>

            <label className={styles.label}>
              Validade (dias)
              <input className={styles.input} type="number" value={validityDays} onChange={(e) => setValidityDays(e.target.value)} min="1" max="90" />
            </label>

            <div className={styles.segmentBadges}>
              <span className={styles.segmentLabel}>Segmentos alvo:</span>
              {preset.targetSegmentKeys.map((key) => (
                <span key={key} className={styles.badge}>{key.replace(/_/g, ' ')}</span>
              ))}
            </div>

            <button
              className={styles.primaryBtn}
              onClick={handleCreate}
              disabled={isCreating || isPreparing || !codePrefix}
              type="button"
            >
              {(isCreating || isPreparing) ? <FiLoader className={styles.spin} size={16} /> : null}
              Criar Campanha
            </button>
          </div>
        )}

        {step === 'prepared' && prepareResult && (
          <div className={styles.summary}>
            <p className={styles.summaryText}>
              Campanha <strong>{codePrefix}</strong> criada com <strong>{descontoLabel}</strong>.
            </p>
            <p className={styles.summaryDetail}>
              {prepareResult.totalSegment} clientes no segmento — <strong>{prepareResult.eligible} elegíveis</strong>
              {prepareResult.excluded > 0 && ` (${prepareResult.excluded} receberam cupom recentemente)`}
            </p>

            {prepareResult.eligible > 0 ? (
              <button className={styles.primaryBtn} onClick={handleDispatch} disabled={isDispatching} type="button">
                <FiSend size={16} />
                Enviar cupom para {prepareResult.eligible} clientes
              </button>
            ) : (
              <p className={styles.emptyMsg}>Nenhum cliente elegível no momento.</p>
            )}
          </div>
        )}

        {step === 'dispatching' && (
          <div className={styles.summary}>
            <FiLoader className={styles.spin} size={32} />
            <p className={styles.summaryText}>Enviando emails em lotes...</p>
          </div>
        )}

        {step === 'done' && (
          <div className={styles.summary}>
            <FiCheck size={32} className={styles.successIcon} />
            <p className={styles.summaryText}>Emails enviados com sucesso!</p>
            <p className={styles.summaryDetail}>Os cupons foram gerados e enviados para os clientes do segmento.</p>
            <button className={styles.primaryBtn} onClick={onClose} type="button">Fechar</button>
          </div>
        )}
      </div>
    </div>
  );
}
```

- [ ] **Step 2: Create the CSS module**

Create `src/components/seller/CampaignModal.module.css` with styles for the modal overlay, form, summary, badges, buttons. Follow the existing modal pattern in `CouponsManagement.tsx` for visual consistency — same border radius, padding, font sizes, and the warm peach palette (#e6a57e for primary buttons, #faf5f0 for backgrounds).

- [ ] **Step 3: Commit**

```bash
git add src/components/seller/CampaignModal.tsx src/components/seller/CampaignModal.module.css
git commit -m "feat(ui): add CampaignModal component with preset form and dispatch flow"
```

---

## Task 10: Campaign Card Component

**Files:**
- Create: `src/components/seller/CampaignCard.tsx`
- Create: `src/components/seller/CampaignCard.module.css`

- [ ] **Step 1: Create the card component**

```typescript
// src/components/seller/CampaignCard.tsx

import { useState } from 'react';
import { FiChevronDown, FiChevronUp, FiSend, FiCheckCircle, FiClock, FiLoader } from 'react-icons/fi';
import type { CampaignWithMetrics, CouponCode } from '../../types/campaign';
import { useSellerCampaigns } from '@hooks/seller/use-seller-campaigns';
import styles from './CampaignCard.module.css';

interface CampaignCardProps {
  campaign: CampaignWithMetrics;
}

const STATUS_MAP: Record<string, { icon: typeof FiSend; label: string; className: string }> = {
  pending: { icon: FiClock, label: 'Pendente', className: 'statusPending' },
  dispatching: { icon: FiLoader, label: 'Enviando', className: 'statusDispatching' },
  completed: { icon: FiCheckCircle, label: 'Concluído', className: 'statusCompleted' },
  failed: { icon: FiSend, label: 'Falhou', className: 'statusFailed' },
};

function formatDiscount(type: string, value: number): string {
  if (type === 'free_shipping') return 'Frete grátis';
  if (type === 'percentage') return `${value}%`;
  return `R$ ${value.toFixed(2).replace('.', ',')}`;
}

export function CampaignCard({ campaign }: CampaignCardProps) {
  const [expanded, setExpanded] = useState(false);
  const { useCampaignCodes } = useSellerCampaigns();
  const codesQuery = useCampaignCodes(expanded ? campaign.id : null);
  const codes = codesQuery.data || [];

  const status = STATUS_MAP[campaign.dispatch_status] || STATUS_MAP.pending;
  const StatusIcon = status.icon;
  const isExpired = new Date(campaign.valid_until) < new Date();

  return (
    <div className={`${styles.card} ${isExpired ? styles.expired : ''}`}>
      <div className={styles.header}>
        <div className={styles.headerLeft}>
          <span className={styles.prefix}>{campaign.code_prefix}</span>
          <span className={styles.discount}>{formatDiscount(campaign.discount_type, campaign.discount_value)}</span>
          <span className={`${styles.status} ${styles[status.className]}`}>
            <StatusIcon size={12} />
            {status.label}
          </span>
        </div>
        <button className={styles.expandBtn} onClick={() => setExpanded(!expanded)} type="button">
          {expanded ? <FiChevronUp size={18} /> : <FiChevronDown size={18} />}
        </button>
      </div>

      <div className={styles.badges}>
        {(campaign.target_segment_keys || []).map((key) => (
          <span key={key} className={styles.segBadge}>{key.replace(/_/g, ' ')}</span>
        ))}
      </div>

      <div className={styles.metrics}>
        <div className={styles.metric}>
          <span className={styles.metricLabel}>Usados</span>
          <span className={styles.metricValue}>{campaign.used_codes}/{campaign.total_codes}</span>
        </div>
        <div className={styles.metric}>
          <span className={styles.metricLabel}>Receita</span>
          <span className={styles.metricValue}>R$ {campaign.revenue.toFixed(0).replace(/\B(?=(\d{3})+(?!\d))/g, '.')}</span>
        </div>
        <div className={styles.metric}>
          <span className={styles.metricLabel}>ROI</span>
          <span className={styles.metricValue}>{campaign.roi > 0 ? `${campaign.roi.toFixed(1)}x` : '—'}</span>
        </div>
      </div>

      {expanded && (
        <div className={styles.codeList}>
          <h4 className={styles.codeListTitle}>Códigos ({codes.length})</h4>
          {codesQuery.isLoading ? (
            <p className={styles.loading}>Carregando...</p>
          ) : codes.length === 0 ? (
            <p className={styles.empty}>Nenhum código gerado</p>
          ) : (
            <table className={styles.codeTable}>
              <thead>
                <tr>
                  <th>Código</th>
                  <th>Status</th>
                  <th>Data</th>
                </tr>
              </thead>
              <tbody>
                {codes.map((code: CouponCode) => (
                  <tr key={code.id}>
                    <td className={styles.codeCell}>{code.code}</td>
                    <td className={styles[`code_${code.status}`] || ''}>{code.status}</td>
                    <td>{code.used_at ? new Date(code.used_at).toLocaleDateString('pt-BR') : code.email_sent_at ? new Date(code.email_sent_at).toLocaleDateString('pt-BR') : '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      )}
    </div>
  );
}
```

- [ ] **Step 2: Create the CSS module**

Create `src/components/seller/CampaignCard.module.css` following the existing card pattern from `CouponsManagement.tsx`. Use warm palette, subtle borders, expand/collapse animation.

- [ ] **Step 3: Commit**

```bash
git add src/components/seller/CampaignCard.tsx src/components/seller/CampaignCard.module.css
git commit -m "feat(ui): add CampaignCard component with expandable code list"
```

---

## Task 11: Integrate Campaigns Tab into CouponsManagement

**Files:**
- Modify: `src/pages/seller/coupons/CouponsManagement.tsx`

- [ ] **Step 1: Add Campanhas tab**

In `src/pages/seller/coupons/CouponsManagement.tsx`:

1. Add imports at the top:
```typescript
import { useSellerCampaigns } from '@hooks/seller/use-seller-campaigns';
import { CampaignCard } from '@components/seller/CampaignCard';
import { CampaignModal } from '@components/seller/CampaignModal';
import type { CampaignPreset } from '../../../types/campaign';
```

2. Add state inside the component (after existing state, around line 77):
```typescript
const [activeTab, setActiveTab] = useState<'cupons' | 'campanhas'>('cupons');
const [campaignModalOpen, setCampaignModalOpen] = useState(false);
const [campaignPreset, setCampaignPreset] = useState<CampaignPreset | null>(null);
const { campaigns, isLoading: campaignsLoading } = useSellerCampaigns();
```

3. Add tab switcher in JSX (before the filter row):
```typescript
<div className={styles.tabs}>
  <button
    className={`${styles.tab} ${activeTab === 'cupons' ? styles.activeTab : ''}`}
    onClick={() => setActiveTab('cupons')}
    type="button"
  >
    Cupons
  </button>
  <button
    className={`${styles.tab} ${activeTab === 'campanhas' ? styles.activeTab : ''}`}
    onClick={() => setActiveTab('campanhas')}
    type="button"
  >
    Campanhas
  </button>
</div>
```

4. Conditionally render based on active tab. Wrap existing coupon content in `{activeTab === 'cupons' && (...)}` and add:
```typescript
{activeTab === 'campanhas' && (
  <div className={styles.campaignList}>
    {campaignsLoading ? (
      <p>Carregando...</p>
    ) : campaigns.length === 0 ? (
      <p className={styles.emptyState}>Nenhuma campanha criada. Crie uma a partir dos insights ou segmentos de clientes no dashboard.</p>
    ) : (
      campaigns.map((c) => <CampaignCard key={c.id} campaign={c} />)
    )}
  </div>
)}

<CampaignModal
  open={campaignModalOpen}
  preset={campaignPreset}
  onClose={() => { setCampaignModalOpen(false); setCampaignPreset(null); }}
/>
```

5. Add tab styles to the existing CSS module.

- [ ] **Step 2: Commit**

```bash
git add src/pages/seller/coupons/CouponsManagement.tsx
git commit -m "feat(ui): add Campanhas tab to CouponsManagement page"
```

---

## Task 12: Wire Campaign Modal to Dashboard (Insights + Segments)

**Files:**
- Modify: `src/components/dashboard/InsightCard.tsx`
- Modify: `src/components/dashboard/CustomerSegmentation.tsx`
- Modify: `src/pages/seller/analytics/SellerAnalyticsPro.tsx`

- [ ] **Step 1: Update InsightCard to support campaign callback**

In `src/components/dashboard/InsightCard.tsx`, add a new prop:

```typescript
interface InsightCardProps {
  insight: DashboardInsight;
  onResolve?: (id: string) => void;
  onCampaignAction?: (insightKey: string) => void;
}
```

Replace the Link CTA for coupon-related insights (lines 33-37):

```typescript
{insight.actionUrl && (
  insight.actionUrl.includes('cupons') && onCampaignAction ? (
    <button
      className={styles.action}
      onClick={() => onCampaignAction(insight.category === 'segmentation' ? 'at_risk_growing' : 'product_low_conversion')}
      type="button"
    >
      {getActionLabel(insight.category, insight.actionUrl)}
      <FiChevronRight size={12} aria-hidden="true" />
    </button>
  ) : (
    <Link to={insight.actionUrl} className={styles.action}>
      {getActionLabel(insight.category, insight.actionUrl)}
      <FiChevronRight size={12} aria-hidden="true" />
    </Link>
  )
)}
```

- [ ] **Step 2: Add campaign button to CustomerSegmentation**

In `src/components/dashboard/CustomerSegmentation.tsx`, add prop:

```typescript
interface CustomerSegmentationProps {
  segments: CustomerSegment[];
  // ... existing props
  onCampaignAction?: (segmentKey: string) => void;
}
```

Replace the suggested action span (line 37):

```typescript
{onCampaignAction ? (
  <button
    className={styles.segmentActionBtn}
    onClick={() => onCampaignAction(seg.key)}
    type="button"
  >
    {seg.suggestedAction} →
  </button>
) : (
  <span className={styles.segmentAction}>{seg.suggestedAction} →</span>
)}
```

Add `.segmentActionBtn` style in the CSS module (same visual as `.segmentAction` but with `cursor: pointer` and hover effect).

- [ ] **Step 3: Wire everything in SellerAnalyticsPro.tsx**

In `src/pages/seller/analytics/SellerAnalyticsPro.tsx`, add:

```typescript
import { CampaignModal } from '@components/seller/CampaignModal';
import { SEGMENT_CAMPAIGN_PRESETS, INSIGHT_CAMPAIGN_PRESETS } from '@hooks/dashboard/constants';
import type { CampaignPreset } from '../../types/campaign';

// Inside component, add state:
const [campaignModal, setCampaignModal] = useState<{ open: boolean; preset: CampaignPreset | null }>({ open: false, preset: null });

// Handler for insights:
const handleInsightCampaign = (insightKey: string) => {
  const presetData = INSIGHT_CAMPAIGN_PRESETS[insightKey];
  if (!presetData) return;
  setCampaignModal({
    open: true,
    preset: { ...presetData, sourceType: 'insight', sourceKey: insightKey },
  });
};

// Handler for segments:
const handleSegmentCampaign = (segmentKey: string) => {
  const presetData = SEGMENT_CAMPAIGN_PRESETS[segmentKey];
  if (!presetData) return;
  setCampaignModal({
    open: true,
    preset: { ...presetData, sourceType: 'segment', sourceKey: segmentKey, targetSegmentKeys: [segmentKey] },
  });
};
```

Pass callbacks to components:
```typescript
<InsightCard
  key={insight.id}
  insight={insight}
  onResolve={insights.resolveInsight}
  onCampaignAction={handleInsightCampaign}
/>

<CustomerSegmentation
  // ... existing props
  onCampaignAction={handleSegmentCampaign}
/>
```

Add modal at the end of the component:
```typescript
<CampaignModal
  open={campaignModal.open}
  preset={campaignModal.preset}
  onClose={() => setCampaignModal({ open: false, preset: null })}
/>
```

- [ ] **Step 4: Commit**

```bash
git add src/components/dashboard/InsightCard.tsx src/components/dashboard/CustomerSegmentation.tsx src/pages/seller/analytics/SellerAnalyticsPro.tsx
git commit -m "feat(dashboard): wire campaign modal to insights and customer segments"
```

---

## Task 13: Checkpoint — Visual Review + Smoke Test

- [ ] **Step 1: Run dev server and test the full flow**

Run: `npm run dev`

Test checklist:
1. Navigate to `/vendedor/analytics-pro?demo` — verify insights render with CTAs
2. Click "Criar cupom" on an insight — verify campaign modal opens with correct preset
3. Click segment action button in customer segmentation — verify modal opens with segment preset
4. Navigate to `/vendedor/cupons` — verify "Campanhas" tab exists (empty state)
5. Verify no console errors

- [ ] **Step 2: Run lint**

Run: `npm run lint`
Expected: No new errors.

- [ ] **Step 3: Run build**

Run: `npm run build`
Expected: Build succeeds with no type errors.

- [ ] **Step 4: Commit any fixes**

```bash
git add -A
git commit -m "fix: address issues found during visual review"
```

---

## Task 14: Update Demo Data with Campaign Presets

**Files:**
- Modify: `src/hooks/dashboard/use-demo-data.ts`

- [ ] **Step 1: Update insight action labels**

The demo insights that link to `/vendedor/cupons` should now indicate they trigger the campaign modal. No URL change needed — the InsightCard component already handles the routing via callback. But verify that insight IDs in the demo match the keys in `INSIGHT_CAMPAIGN_PRESETS`.

Update the demo segmentation insights to use keys that match:

In the `allInsights` array, ensure the segmentation insight with "Clientes Fiéis Estão Sumindo" uses a consistent source key. The InsightCard maps `category === 'segmentation'` to `'at_risk_growing'`, which matches `INSIGHT_CAMPAIGN_PRESETS`.

No code changes needed if the mapping is already correct. Verify and adjust if necessary.

- [ ] **Step 2: Commit if changes were made**

```bash
git add src/hooks/dashboard/use-demo-data.ts
git commit -m "fix(demo): align insight keys with campaign presets"
```

---

## Summary

| Task | What | Files |
|---|---|---|
| 1 | Database migration | 1 SQL file (4 tables, triggers, RLS) |
| 2 | Shared types | 1 TypeScript file |
| 3 | Campaign presets | Modify constants.ts |
| 4 | Email template | 2 template files + barrel export |
| 5 | Edge: prepare-campaign | 1 edge function |
| 6 | Edge: dispatch-campaign-emails | 1 edge function |
| 7 | Seller campaigns hook | 1 hook file |
| 8 | Checkout validation | Modify 2 checkout hooks |
| 9 | Campaign modal | 1 component + CSS |
| 10 | Campaign card | 1 component + CSS |
| 11 | Campaigns tab | Modify CouponsManagement |
| 12 | Dashboard wiring | Modify 3 dashboard files |
| 13 | Visual review checkpoint | Testing |
| 14 | Demo data alignment | Verify demo data |
