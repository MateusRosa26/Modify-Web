# PIX Pendente — Email + Página de Regeneração + Webhook — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add PIX payment email fallback with QR code persistence, dedicated payment page, PIX regeneration, and Mercado Pago webhook for automatic status detection.

**Architecture:** New DB columns on `orders` for PIX data + access token. Email templates rendered client-side via existing `EmailService`. Dedicated public page (`/pedido/:orderId/pix`) protected by UUID token. Three new Edge Functions: `mp-webhook` (MP notifications), `mp-regenerate-pix` (new QR code), `get-pix-status` (public data fetch). Existing `mp-process-payment` modified to persist PIX data and send email.

**Tech Stack:** React 19 + TypeScript + Vite, Supabase (PostgreSQL + Edge Functions), Mercado Pago API, Resend (email)

**Spec:** `docs/superpowers/specs/2026-03-24-pix-pending-email-design.md`

---

## File Structure

### New Files
| File | Responsibility |
|------|---------------|
| `supabase/migrations/20260324100000_pix_columns.sql` | Migration: PIX columns + RPC |
| `src/utils/email/templates/buyer-pix-pending.ts` | Email template: PIX pendente |
| `src/utils/email/templates/buyer-pix-expired.ts` | Email template: PIX expirado |
| `src/pages/checkout/PixPaymentPage.tsx` | Dedicated PIX payment page |
| `src/pages/checkout/PixPaymentPage.css` | Styles for PIX page |
| `supabase/functions/get-pix-status/index.ts` | Edge Function: fetch PIX data by token |
| `supabase/functions/mp-regenerate-pix/index.ts` | Edge Function: create new PIX payment |
| `supabase/functions/mp-webhook/index.ts` | Edge Function: MP payment notifications |

### Modified Files
| File | Change |
|------|--------|
| `supabase/functions/mp-process-payment/index.ts` | Add `date_of_expiration`, save PIX data, send email |
| `src/utils/email/templates.ts` | Register 2 new templates |
| `src/app/routes/public.routes.tsx` | Add `/pedido/:orderId/pix` route |
| `src/components/checkout/CheckoutPaymentStepV2.tsx` | Update "30 minutos" → "1 hora" |
| `.env.example` | Add `MP_WEBHOOK_URL`, `MP_WEBHOOK_SECRET` |

---

## Task 1: Database Migration

**Files:**
- Create: `supabase/migrations/20260324100000_pix_columns.sql`

- [ ] **Step 1: Write migration SQL**

```sql
-- PIX payment data columns + access token + regeneration counter
ALTER TABLE orders
  ADD COLUMN IF NOT EXISTS pix_qr_code text,
  ADD COLUMN IF NOT EXISTS pix_qr_code_base64 text,
  ADD COLUMN IF NOT EXISTS pix_ticket_url text,
  ADD COLUMN IF NOT EXISTS pix_expires_at timestamptz,
  ADD COLUMN IF NOT EXISTS pix_access_token uuid NOT NULL DEFAULT gen_random_uuid(),
  ADD COLUMN IF NOT EXISTS pix_regeneration_count integer NOT NULL DEFAULT 0;

-- Backfill existing orders that got NULL from the ADD COLUMN
UPDATE orders SET pix_access_token = gen_random_uuid() WHERE pix_access_token IS NULL;
UPDATE orders SET pix_regeneration_count = 0 WHERE pix_regeneration_count IS NULL;

-- Unique index for token lookup
CREATE UNIQUE INDEX IF NOT EXISTS idx_orders_pix_access_token
  ON orders (pix_access_token);

-- RPC for public (unauthenticated) PIX data fetch
CREATE OR REPLACE FUNCTION get_pix_order_by_token(p_order_id uuid, p_token uuid)
RETURNS TABLE (
  order_number text,
  total_amount numeric,
  pix_qr_code text,
  pix_qr_code_base64 text,
  pix_ticket_url text,
  pix_expires_at timestamptz,
  payment_status text,
  pix_regeneration_count integer
)
LANGUAGE sql
SECURITY DEFINER
STABLE
AS $$
  SELECT
    o.order_number,
    o.total_amount,
    o.pix_qr_code,
    o.pix_qr_code_base64,
    o.pix_ticket_url,
    o.pix_expires_at,
    o.payment_status,
    o.pix_regeneration_count
  FROM orders o
  WHERE o.id = p_order_id
    AND o.pix_access_token = p_token;
$$;
```

- [ ] **Step 2: Apply migration**

Run via Supabase MCP tool `apply_migration` or:
```bash
# If using Supabase CLI locally
supabase db push
```

- [ ] **Step 3: Verify columns exist**

```sql
SELECT column_name, data_type, column_default
FROM information_schema.columns
WHERE table_name = 'orders'
  AND column_name LIKE 'pix_%';
```

Expected: 6 rows (pix_qr_code, pix_qr_code_base64, pix_ticket_url, pix_expires_at, pix_access_token, pix_regeneration_count)

- [ ] **Step 4: Verify RPC works**

```sql
-- Should return empty (no matching order)
SELECT * FROM get_pix_order_by_token('00000000-0000-0000-0000-000000000000'::uuid, '00000000-0000-0000-0000-000000000000'::uuid);
```

- [ ] **Step 5: Commit**

```bash
git add supabase/migrations/20260324100000_pix_columns.sql
git commit -m "feat(db): add PIX payment columns and get_pix_order_by_token RPC"
```

---

## Task 2: Email Template — buyer_pix_pending

**Files:**
- Create: `src/utils/email/templates/buyer-pix-pending.ts`
- Modify: `src/utils/email/templates.ts:161-210`

- [ ] **Step 1: Create the template file**

Create `src/utils/email/templates/buyer-pix-pending.ts`:

```typescript
/**
 * Template: PIX Pendente para o comprador
 * Gatilho: Pagamento PIX gerado (status pending) em mp-process-payment.
 * Conteúdo: código copia-e-cola, link MP (QR visual), prazo, link página dedicada.
 */

import { wrapEmailLayout } from '../layout';

export interface BuyerPixPendingEmailData {
  nome_cliente: string;
  numero_pedido: string;
  valor_total: string;
  pix_qr_code: string;
  pix_ticket_url: string;
  pix_expires_at: string;   // ISO string
  pix_page_url: string;     // URL completa com token
}

function formatExpiry(isoDate: string): string {
  const d = new Date(isoDate);
  return d.toLocaleString('pt-BR', {
    timeZone: 'America/Sao_Paulo',
    hour: '2-digit',
    minute: '2-digit',
    day: '2-digit',
    month: '2-digit',
  }).replace(',', ' de');
}

const esc = (s: string) =>
  String(s ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');

export function buyerPixPendingTemplate(data: BuyerPixPendingEmailData) {
  const { nome_cliente, numero_pedido, valor_total, pix_qr_code, pix_ticket_url, pix_expires_at, pix_page_url } = data;
  const expiry = formatExpiry(pix_expires_at);

  const contentHtml = `
    <h2 style="color:#333;">Olá, ${esc(nome_cliente)}!</h2>
    <p>Seu pedido <strong>#${esc(numero_pedido)}</strong> foi criado com sucesso. Para finalizar, realize o pagamento via PIX.</p>

    <div style="background:#fff8f0;border:2px solid #e6a57e;border-radius:8px;padding:20px;margin:20px 0;">
      <p style="margin:0 0 8px 0;font-weight:600;color:#333;">Valor: R$ ${esc(valor_total)}</p>
      <p style="margin:0 0 4px 0;font-weight:600;color:#c0392b;">⏰ Pague até ${expiry}</p>
    </div>

    <p style="font-weight:600;">Código PIX (copia e cola):</p>
    <div style="background:#f3f4f6;border:1px solid #d1d5db;border-radius:6px;padding:12px;word-break:break-all;font-family:monospace;font-size:13px;margin:8px 0 20px 0;">
      ${esc(pix_qr_code)}
    </div>

    <div style="text-align:center;margin:24px 0;">
      <a href="${esc(pix_ticket_url)}" style="display:inline-block;background:#e6a57e;color:white !important;padding:14px 28px;text-decoration:none;border-radius:6px;font-weight:600;">Ver QR Code no Mercado Pago</a>
    </div>

    <p style="color:#666;font-size:14px;">Ou acesse a <a href="${esc(pix_page_url)}" style="color:#e6a57e;font-weight:600;">página do seu pagamento</a> para copiar o código ou gerar um novo PIX caso expire.</p>
  `;

  const html = wrapEmailLayout({
    title: `PIX Pendente — Pedido #${numero_pedido}`,
    headerTitle: 'Pagamento PIX Pendente',
    headerSubtitle: `Pedido #${numero_pedido}`,
    contentHtml,
  });

  const text = `Olá, ${nome_cliente}!\n\nSeu pedido #${numero_pedido} foi criado. Finalize o pagamento via PIX.\n\nValor: R$ ${valor_total}\nPague até: ${expiry}\n\nCódigo PIX (copia e cola):\n${pix_qr_code}\n\nVer QR Code: ${pix_ticket_url}\nPágina do pagamento: ${pix_page_url}\n\nEquipe Modify`;

  return { subject: `PIX Pendente — Pedido #${numero_pedido}`, html, text };
}
```

- [ ] **Step 2: Register in templates.ts**

In `src/utils/email/templates.ts`, add import after line 182:

```typescript
import { buyerPixPendingTemplate } from './templates/buyer-pix-pending';
```

Add entry in the `templates` object (after line 209, before `};`):

```typescript
  buyer_pix_pending: buyerPixPendingTemplate as (data: any) => EmailTemplate,
```

- [ ] **Step 3: Verify template renders**

If the project has an email preview page at `/dev/email-preview`, test with sample data. Otherwise verify with:

```bash
npm run build
```

Expected: No TypeScript errors.

- [ ] **Step 4: Commit**

```bash
git add src/utils/email/templates/buyer-pix-pending.ts src/utils/email/templates.ts
git commit -m "feat(email): add buyer_pix_pending email template"
```

---

## Task 3: Email Template — buyer_pix_expired

**Files:**
- Create: `src/utils/email/templates/buyer-pix-expired.ts`
- Modify: `src/utils/email/templates.ts`

- [ ] **Step 1: Create the template file**

Create `src/utils/email/templates/buyer-pix-expired.ts`:

```typescript
/**
 * Template: PIX Expirado para o comprador
 * Gatilho: Webhook MP detecta pagamento cancelled/expired.
 * Conteúdo: aviso de expiração + link para gerar novo PIX.
 */

import { wrapEmailLayout } from '../layout';

export interface BuyerPixExpiredEmailData {
  nome_cliente: string;
  numero_pedido: string;
  valor_total: string;
  pix_page_url: string;
}

const esc = (s: string) =>
  String(s ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');

export function buyerPixExpiredTemplate(data: BuyerPixExpiredEmailData) {
  const { nome_cliente, numero_pedido, valor_total, pix_page_url } = data;

  const contentHtml = `
    <h2 style="color:#333;">Olá, ${esc(nome_cliente)}!</h2>
    <p>O prazo do PIX para o pedido <strong>#${esc(numero_pedido)}</strong> no valor de <strong>R$ ${esc(valor_total)}</strong> expirou.</p>
    <p>Mas não se preocupe! Você pode gerar um novo código PIX e finalizar sua compra.</p>

    <div style="text-align:center;margin:28px 0;">
      <a href="${esc(pix_page_url)}" style="display:inline-block;background:#e6a57e;color:white !important;padding:14px 28px;text-decoration:none;border-radius:6px;font-weight:600;">Gerar novo PIX</a>
    </div>

    <p style="color:#666;font-size:14px;">Se você já realizou o pagamento por outro meio, desconsidere este email.</p>
  `;

  const html = wrapEmailLayout({
    title: `PIX Expirado — Pedido #${numero_pedido}`,
    headerTitle: 'PIX Expirado',
    headerSubtitle: `Pedido #${numero_pedido}`,
    contentHtml,
  });

  const text = `Olá, ${nome_cliente}!\n\nO prazo do PIX para o pedido #${numero_pedido} (R$ ${valor_total}) expirou.\n\nGere um novo PIX: ${pix_page_url}\n\nSe já pagou por outro meio, desconsidere este email.\n\nEquipe Modify`;

  return { subject: `PIX Expirado — Pedido #${numero_pedido}`, html, text };
}
```

- [ ] **Step 2: Register in templates.ts**

Add import:
```typescript
import { buyerPixExpiredTemplate } from './templates/buyer-pix-expired';
```

Add entry:
```typescript
  buyer_pix_expired: buyerPixExpiredTemplate as (data: any) => EmailTemplate,
```

- [ ] **Step 3: Build check**

```bash
npm run build
```

- [ ] **Step 4: Commit**

```bash
git add src/utils/email/templates/buyer-pix-expired.ts src/utils/email/templates.ts
git commit -m "feat(email): add buyer_pix_expired email template"
```

---

## Task 4: Modify mp-process-payment — PIX data persistence + email

**Files:**
- Modify: `supabase/functions/mp-process-payment/index.ts`

**Context:** The PIX branch starts at line 205. After payment creation, the order update is at lines 292-301. PIX response extraction is at lines 321-326.

- [ ] **Step 1: Add date_of_expiration to PIX payload**

At line 205-207, replace the PIX block:

```typescript
  } else if (payment_type === "pix") {
    paymentPayload.payment_method_id = "pix";
    paymentPayload.payer.identification = { type: "CPF", number: payer_cpf!.replace(/\D/g, "") };
    paymentPayload.date_of_expiration = new Date(Date.now() + 60 * 60 * 1000).toISOString();
  }
```

- [ ] **Step 2: Save PIX data to orders after payment creation**

After the order update block (line 301, after `.eq("id", order_id);`), add PIX-specific update:

```typescript
    // 7b. Salvar dados PIX no pedido (se aplicável)
    if (payment_type === "pix" && mpData.point_of_interaction?.transaction_data) {
      const txData = mpData.point_of_interaction.transaction_data;
      const pixExpiresAt = paymentPayload.date_of_expiration;

      const { error: pixUpdateError } = await supabaseAdmin
        .from("orders")
        .update({
          pix_qr_code: txData.qr_code,
          pix_qr_code_base64: txData.qr_code_base64,
          pix_ticket_url: txData.ticket_url,
          pix_expires_at: pixExpiresAt,
        })
        .eq("id", order_id);

      if (pixUpdateError) {
        console.error("Erro ao salvar dados PIX:", pixUpdateError);
      }
    }
```

- [ ] **Step 3: Send buyer_pix_pending email**

After the PIX data save block, add email dispatch:

```typescript
    // 7c. Enviar email de PIX pendente
    if (payment_type === "pix" && mpData.point_of_interaction?.transaction_data) {
      try {
        // Fetch order details + pix_access_token
        const { data: orderForEmail } = await supabaseAdmin
          .from("orders")
          .select("order_number, total_amount, pix_access_token")
          .eq("id", order_id)
          .single();

        if (orderForEmail) {
          const appUrl = Deno.env.get("VITE_APP_URL") || Deno.env.get("APP_URL") || "https://www.modifybr.com.br";
          const pixPageUrl = `${appUrl}/pedido/${order_id}/pix?token=${orderForEmail.pix_access_token}`;
          const txData = mpData.point_of_interaction!.transaction_data!;

          // Fetch buyer name
          const { data: buyer } = await supabaseAdmin
            .from("users")
            .select("full_name")
            .eq("id", user.id)
            .single();

          // Build email inline since Edge Functions don't share src/utils/email
          const formatExpiry = (iso: string) => {
            const d = new Date(iso);
            // Use Brazil timezone (BRT/BRST) for user-facing dates
            return d.toLocaleString("pt-BR", {
              timeZone: "America/Sao_Paulo",
              hour: "2-digit",
              minute: "2-digit",
              day: "2-digit",
              month: "2-digit",
            }).replace(",", " de");
          };
          const esc = (s: string) => String(s ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
          const expiry = formatExpiry(paymentPayload.date_of_expiration);
          const nome = buyer?.full_name || "Cliente";
          const numPedido = orderForEmail.order_number;
          const valorTotal = Number(orderForEmail.total_amount).toFixed(2).replace(".", ",");

          const emailHtml = `<!DOCTYPE html><html lang="pt-BR"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1.0"><title>PIX Pendente</title><style>body{font-family:Arial,sans-serif;line-height:1.6;color:#333;margin:0}.container{max-width:600px;margin:0 auto;padding:20px}.header{background:#FAFAFA;padding:24px 20px;text-align:center;border-radius:8px 8px 0 0}.content{padding:30px;background:#f9f9f9;border:1px solid #eee;border-top:4px solid #e6a57e}.footer{text-align:center;padding:20px;color:#666;font-size:14px}</style></head><body><div class="container"><div class="header"><p style="font-size:18px;font-weight:600;margin:0;">Pagamento PIX Pendente</p><p style="color:#666;margin:4px 0 0;">Pedido #${esc(numPedido)}</p></div><div class="content"><h2 style="color:#333;">Olá, ${esc(nome)}!</h2><p>Seu pedido <strong>#${esc(numPedido)}</strong> foi criado com sucesso. Para finalizar, realize o pagamento via PIX.</p><div style="background:#fff8f0;border:2px solid #e6a57e;border-radius:8px;padding:20px;margin:20px 0;"><p style="margin:0 0 8px 0;font-weight:600;color:#333;">Valor: R$ ${esc(valorTotal)}</p><p style="margin:0;font-weight:600;color:#c0392b;">⏰ Pague até ${expiry}</p></div><p style="font-weight:600;">Código PIX (copia e cola):</p><div style="background:#f3f4f6;border:1px solid #d1d5db;border-radius:6px;padding:12px;word-break:break-all;font-family:monospace;font-size:13px;margin:8px 0 20px 0;">${esc(txData.qr_code ?? "")}</div><div style="text-align:center;margin:24px 0;"><a href="${esc(txData.ticket_url ?? "")}" style="display:inline-block;background:#e6a57e;color:white !important;padding:14px 28px;text-decoration:none;border-radius:6px;font-weight:600;">Ver QR Code no Mercado Pago</a></div><p style="color:#666;font-size:14px;">Ou acesse a <a href="${esc(pixPageUrl)}" style="color:#e6a57e;font-weight:600;">página do seu pagamento</a> para copiar o código ou gerar um novo PIX caso expire.</p></div><div class="footer"><p>© ${new Date().getFullYear()} Modify</p></div></div></body></html>`;

          const emailText = `Olá, ${nome}!\n\nSeu pedido #${numPedido} foi criado. Finalize o pagamento via PIX.\n\nValor: R$ ${valorTotal}\nPague até: ${expiry}\n\nCódigo PIX (copia e cola):\n${txData.qr_code}\n\nVer QR Code: ${txData.ticket_url}\nPágina do pagamento: ${pixPageUrl}\n\nEquipe Modify`;

          await supabaseAdmin.functions.invoke("send-email", {
            body: {
              to: payer_email,
              subject: `PIX Pendente — Pedido #${numPedido}`,
              html: emailHtml,
              text: emailText,
            },
          });
          console.log("Email buyer_pix_pending enviado para:", payer_email);
        }
      } catch (emailErr) {
        // Non-blocking — don't fail the payment if email fails
        console.error("Erro ao enviar email PIX pendente:", emailErr);
      }
    }
```

> **Note:** The email is built inline because Edge Functions don't have access to `src/utils/email/templates`. This matches the pattern used in `melhor-envio-webhook/index.ts` (lines 23-51).

- [ ] **Step 4: Update idempotency key for PIX**

At line 172, the idempotency key is `${order_id}-${payment_type}`. This works for the first payment but blocks regeneration. Change to:

```typescript
    const idempotencyKey = payment_type === "pix"
      ? `${order_id}-pix-0`  // First PIX attempt; regeneration uses -1, -2, etc.
      : `${order_id}-${payment_type}`;
```

- [ ] **Step 5: Deploy and test**

```bash
supabase functions deploy mp-process-payment
```

- [ ] **Step 6: Commit**

```bash
git add supabase/functions/mp-process-payment/index.ts
git commit -m "feat(pix): persist PIX data, set 1h expiration, send pending email"
```

---

## Task 5: Update checkout UI — "30 minutos" → "1 hora"

**Files:**
- Modify: `src/components/checkout/CheckoutPaymentStepV2.tsx:305`

- [ ] **Step 1: Update expiration text**

At line 305, change:
```
O Pix expira em 30 minutos.
```
to:
```
O Pix expira em 1 hora.
```

- [ ] **Step 2: Build check**

```bash
npm run build
```

- [ ] **Step 3: Commit**

```bash
git add src/components/checkout/CheckoutPaymentStepV2.tsx
git commit -m "fix(checkout): update PIX expiration text to 1 hour"
```

---

## Task 6: Edge Function — get-pix-status

**Files:**
- Create: `supabase/functions/get-pix-status/index.ts`

- [ ] **Step 1: Create the Edge Function**

```typescript
/**
 * Edge Function: get-pix-status
 * Public endpoint (no auth required) — validates via pix_access_token.
 * Returns PIX order data for the dedicated payment page.
 */

import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "npm:@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Content-Type": "application/json",
};

function jsonResponse(body: object, status: number) {
  return new Response(JSON.stringify(body), { status, headers: corsHeaders });
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  if (req.method !== "POST") {
    return jsonResponse({ error: "Method not allowed" }, 405);
  }

  try {
    const { order_id, token } = await req.json() as { order_id?: string; token?: string };

    if (!order_id || !token) {
      return jsonResponse({ error: "Missing order_id or token" }, 400);
    }

    const supabaseAdmin = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
    );

    const { data, error } = await supabaseAdmin.rpc("get_pix_order_by_token", {
      p_order_id: order_id,
      p_token: token,
    });

    if (error || !data || data.length === 0) {
      return jsonResponse({ error: "Pedido não encontrado" }, 404);
    }

    return jsonResponse({ success: true, order: data[0] }, 200);
  } catch (err) {
    console.error("Erro em get-pix-status:", err);
    return jsonResponse({ error: "Erro interno" }, 500);
  }
});
```

- [ ] **Step 2: Deploy**

```bash
supabase functions deploy get-pix-status
```

- [ ] **Step 3: Commit**

```bash
git add supabase/functions/get-pix-status/index.ts
git commit -m "feat(pix): add get-pix-status edge function for public PIX page"
```

---

## Task 7: Frontend — PixPaymentPage

**Files:**
- Create: `src/pages/checkout/PixPaymentPage.tsx`
- Create: `src/pages/checkout/PixPaymentPage.css`
- Modify: `src/app/routes/public.routes.tsx`

- [ ] **Step 1: Create PixPaymentPage.css**

Create `src/pages/checkout/PixPaymentPage.css`:

```css
.pix-page {
  min-height: 100vh;
  background: #f9fafb;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 20px;
  font-family: 'Inter', sans-serif;
}

.pix-page__card {
  background: white;
  border-radius: 12px;
  box-shadow: 0 4px 24px rgba(0,0,0,0.08);
  max-width: 480px;
  width: 100%;
  overflow: hidden;
}

.pix-page__header {
  background: linear-gradient(135deg, #e6a57e 0%, #d4956e 100%);
  color: white;
  padding: 24px;
  text-align: center;
}

.pix-page__header h1 {
  margin: 0;
  font-size: 1.25rem;
  font-weight: 600;
}

.pix-page__header p {
  margin: 4px 0 0;
  opacity: 0.9;
  font-size: 0.9rem;
}

.pix-page__body {
  padding: 24px;
}

.pix-page__amount {
  text-align: center;
  font-size: 1.5rem;
  font-weight: 700;
  color: #333;
  margin: 0 0 8px;
}

.pix-page__countdown {
  text-align: center;
  font-size: 0.95rem;
  color: #c0392b;
  font-weight: 600;
  margin: 0 0 20px;
}

.pix-page__countdown--expired {
  color: #999;
}

.pix-page__qr {
  text-align: center;
  margin: 20px 0;
}

.pix-page__qr img {
  max-width: 220px;
  border-radius: 8px;
}

.pix-page__code-label {
  font-weight: 600;
  font-size: 0.9rem;
  margin: 16px 0 8px;
  color: #333;
}

.pix-page__code {
  background: #f3f4f6;
  border: 1px solid #d1d5db;
  border-radius: 6px;
  padding: 12px;
  word-break: break-all;
  font-family: monospace;
  font-size: 0.8rem;
  color: #555;
  margin-bottom: 12px;
}

.pix-page__copy-btn {
  display: block;
  width: 100%;
  background: #e6a57e;
  color: white;
  border: none;
  padding: 12px;
  border-radius: 6px;
  font-weight: 600;
  font-size: 1rem;
  cursor: pointer;
  transition: background 0.2s;
}

.pix-page__copy-btn:hover {
  background: #d4956e;
}

.pix-page__copy-btn--copied {
  background: #27ae60;
}

.pix-page__copy-btn--copied:hover {
  background: #219a52;
}

.pix-page__regenerate-btn {
  display: block;
  width: 100%;
  background: #e6a57e;
  color: white;
  border: none;
  padding: 14px;
  border-radius: 6px;
  font-weight: 600;
  font-size: 1rem;
  cursor: pointer;
  margin-top: 16px;
}

.pix-page__regenerate-btn:disabled {
  background: #ccc;
  cursor: not-allowed;
}

.pix-page__remaining {
  text-align: center;
  font-size: 0.85rem;
  color: #999;
  margin-top: 8px;
}

.pix-page__success {
  text-align: center;
  padding: 40px 24px;
}

.pix-page__success h2 {
  color: #27ae60;
  margin: 0 0 12px;
}

.pix-page__error {
  text-align: center;
  padding: 60px 24px;
  color: #999;
}

.pix-page__loading {
  text-align: center;
  padding: 60px 24px;
  color: #999;
}

.pix-page__limit {
  text-align: center;
  padding: 20px;
  color: #666;
  font-size: 0.9rem;
}
```

- [ ] **Step 2: Create PixPaymentPage.tsx**

Create `src/pages/checkout/PixPaymentPage.tsx`:

```tsx
import { useState, useEffect, useCallback } from 'react';
import { useParams, useSearchParams } from 'react-router-dom';
import { supabase } from '@lib/supabase';
import './PixPaymentPage.css';

interface PixOrderData {
  order_number: string;
  total_amount: number;
  pix_qr_code: string | null;
  pix_qr_code_base64: string | null;
  pix_ticket_url: string | null;
  pix_expires_at: string | null;
  payment_status: string;
  pix_regeneration_count: number;
}

const MAX_REGENERATIONS = 5;

export function PixPaymentPage() {
  const { orderId } = useParams<{ orderId: string }>();
  const [searchParams] = useSearchParams();
  const token = searchParams.get('token');

  const [order, setOrder] = useState<PixOrderData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const [copied, setCopied] = useState(false);
  const [regenerating, setRegenerating] = useState(false);
  const [countdown, setCountdown] = useState('');
  const [expired, setExpired] = useState(false);

  const fetchOrder = useCallback(async () => {
    if (!orderId || !token) { setError(true); setLoading(false); return; }

    try {
      const { data, error: fetchErr } = await supabase.functions.invoke('get-pix-status', {
        body: { order_id: orderId, token },
      });

      if (fetchErr || !data?.success) { setError(true); setLoading(false); return; }
      setOrder(data.order);
      setExpired(data.order.pix_expires_at ? new Date(data.order.pix_expires_at) <= new Date() : true);
    } catch {
      setError(true);
    } finally {
      setLoading(false);
    }
  }, [orderId, token]);

  useEffect(() => { fetchOrder(); }, [fetchOrder]);

  // Countdown timer
  useEffect(() => {
    if (!order?.pix_expires_at || order.payment_status === 'PAID') return;

    const updateCountdown = () => {
      const now = new Date().getTime();
      const exp = new Date(order.pix_expires_at!).getTime();
      const diff = exp - now;

      if (diff <= 0) {
        setExpired(true);
        setCountdown('Expirado');
        return;
      }

      const mins = Math.floor(diff / 60000);
      const secs = Math.floor((diff % 60000) / 1000);
      setCountdown(`${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`);
      setExpired(false);
    };

    updateCountdown();
    const interval = setInterval(updateCountdown, 1000);
    return () => clearInterval(interval);
  }, [order?.pix_expires_at, order?.payment_status]);

  const handleCopy = async () => {
    if (!order?.pix_qr_code) return;
    try {
      await navigator.clipboard.writeText(order.pix_qr_code);
      setCopied(true);
      setTimeout(() => setCopied(false), 3000);
    } catch { /* clipboard API may fail in some contexts */ }
  };

  const handleRegenerate = async () => {
    if (!orderId || !token || regenerating) return;
    setRegenerating(true);

    try {
      const { data, error: regenErr } = await supabase.functions.invoke('mp-regenerate-pix', {
        body: { order_id: orderId, pix_access_token: token },
      });

      if (regenErr || !data?.success) {
        alert(data?.error || 'Erro ao gerar novo PIX. Tente novamente.');
        return;
      }

      // Refresh order data
      await fetchOrder();
    } catch {
      alert('Erro ao gerar novo PIX. Tente novamente.');
    } finally {
      setRegenerating(false);
    }
  };

  if (loading) return <div className="pix-page"><div className="pix-page__loading">Carregando...</div></div>;
  if (error || !order) return <div className="pix-page"><div className="pix-page__error"><h2>Página não encontrada</h2><p>O link pode estar incorreto ou expirado.</p></div></div>;

  // Order already paid
  if (order.payment_status === 'PAID') {
    return (
      <div className="pix-page">
        <div className="pix-page__card">
          <div className="pix-page__header">
            <h1>Pagamento Confirmado</h1>
            <p>Pedido #{order.order_number}</p>
          </div>
          <div className="pix-page__success">
            <h2>Pagamento recebido!</h2>
            <p>Seu pedido #{order.order_number} já foi confirmado.</p>
          </div>
        </div>
      </div>
    );
  }

  const canRegenerate = order.pix_regeneration_count < MAX_REGENERATIONS;

  return (
    <div className="pix-page">
      <div className="pix-page__card">
        <div className="pix-page__header">
          <h1>Pagamento PIX</h1>
          <p>Pedido #{order.order_number}</p>
        </div>
        <div className="pix-page__body">
          <p className="pix-page__amount">R$ {Number(order.total_amount).toFixed(2).replace('.', ',')}</p>
          <p className={`pix-page__countdown ${expired ? 'pix-page__countdown--expired' : ''}`}>
            {expired ? 'PIX expirado' : `Expira em ${countdown}`}
          </p>

          {!expired && order.pix_qr_code_base64 && (
            <div className="pix-page__qr">
              <img src={`data:image/png;base64,${order.pix_qr_code_base64}`} alt="QR Code PIX" />
            </div>
          )}

          {!expired && order.pix_qr_code && (
            <>
              <p className="pix-page__code-label">Código PIX (copia e cola):</p>
              <div className="pix-page__code">{order.pix_qr_code}</div>
              <button
                className={`pix-page__copy-btn ${copied ? 'pix-page__copy-btn--copied' : ''}`}
                onClick={handleCopy}
              >
                {copied ? 'Copiado!' : 'Copiar código PIX'}
              </button>
            </>
          )}

          {expired && canRegenerate && (
            <>
              <p style={{ textAlign: 'center', color: '#666', margin: '20px 0' }}>
                O prazo do PIX expirou. Gere um novo código para finalizar sua compra.
              </p>
              <button
                className="pix-page__regenerate-btn"
                onClick={handleRegenerate}
                disabled={regenerating}
              >
                {regenerating ? 'Gerando...' : 'Gerar novo PIX'}
              </button>
              <p className="pix-page__remaining">
                {MAX_REGENERATIONS - order.pix_regeneration_count} regenerações restantes
              </p>
            </>
          )}

          {expired && !canRegenerate && (
            <div className="pix-page__limit">
              <p>Limite de regenerações atingido.</p>
              <p>Entre em contato com nosso suporte para finalizar seu pedido.</p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
```

- [ ] **Step 3: Add route in public.routes.tsx**

In `src/app/routes/public.routes.tsx`, add import at the top:

```typescript
const PixPaymentPage = lazy(() =>
  import('@pages/checkout/PixPaymentPage').then(m => ({ default: m.PixPaymentPage }))
)
```

Add route in the "Rotas sem MarketplaceLayout" section (after line 106):

```tsx
    <Route path="/pedido/:orderId/pix" element={<Suspense fallback={<PageFallback />}><PixPaymentPage /></Suspense>} />
```

- [ ] **Step 4: Build check**

```bash
npm run build
```

- [ ] **Step 5: Commit**

```bash
git add src/pages/checkout/PixPaymentPage.tsx src/pages/checkout/PixPaymentPage.css src/app/routes/public.routes.tsx
git commit -m "feat(pix): add dedicated PIX payment page with countdown and regeneration"
```

---

## Task 8: Edge Function — mp-regenerate-pix

**Files:**
- Create: `supabase/functions/mp-regenerate-pix/index.ts`

- [ ] **Step 1: Create the Edge Function**

```typescript
/**
 * Edge Function: mp-regenerate-pix
 * Public endpoint (anon) — authorized via pix_access_token.
 * Creates a new PIX payment for an order with expired PIX.
 */

import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "npm:@supabase/supabase-js@2";

const MP_PAYMENTS_URL = "https://api.mercadopago.com/v1/payments";
const MAX_REGENERATIONS = 5;

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Content-Type": "application/json",
};

function jsonResponse(body: object, status: number) {
  return new Response(JSON.stringify(body), { status, headers: corsHeaders });
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") return jsonResponse({ error: "Method not allowed" }, 405);

  try {
    const { order_id, pix_access_token } = await req.json() as {
      order_id?: string;
      pix_access_token?: string;
    };

    if (!order_id || !pix_access_token) {
      return jsonResponse({ error: "Missing order_id or pix_access_token" }, 400);
    }

    const supabaseAdmin = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
    );

    // 1. Validate token + fetch order
    const { data: order, error: orderError } = await supabaseAdmin
      .from("orders")
      .select("id, seller_id, user_id, total_amount, subtotal, shipping_cost, discount_amount, mp_payment_id, payment_status, pix_regeneration_count, pix_access_token, coupon_code, platform_subsidy, seller_subsidy, order_number")
      .eq("id", order_id)
      .eq("pix_access_token", pix_access_token)
      .single();

    if (orderError || !order) {
      return jsonResponse({ error: "Pedido não encontrado" }, 404);
    }

    // 2. Check status allows regeneration
    if (order.payment_status !== "PENDING" && order.payment_status !== "FAILED") {
      return jsonResponse({ error: "Pedido já foi pago ou não permite regeneração" }, 400);
    }

    // 3. Check regeneration limit
    if (order.pix_regeneration_count >= MAX_REGENERATIONS) {
      return jsonResponse({ error: "Limite de regenerações atingido", remaining: 0 }, 429);
    }

    // 4. Get seller MP credentials
    const encKey = Deno.env.get("TOKENS_ENCRYPTION_KEY");
    if (!encKey) return jsonResponse({ error: "Server misconfigured" }, 500);

    const [credResult, feeResult] = await Promise.all([
      supabaseAdmin.rpc("get_decrypted_mp_credentials", {
        p_seller_id: order.seller_id,
        p_key: encKey,
      }),
      supabaseAdmin.rpc("get_seller_fee_percent", {
        seller_id_param: order.seller_id,
      }),
    ]);

    const { data: credentials, error: credError } = credResult;
    if (credError || !credentials || credentials.length === 0) {
      return jsonResponse({ error: "Vendedor não conectado ao Mercado Pago" }, 400);
    }

    const sellerAccessToken = (credentials[0] as { mp_access_token?: string }).mp_access_token;
    if (!sellerAccessToken) {
      return jsonResponse({ error: "Credenciais do vendedor inválidas" }, 400);
    }

    // 5. Cancel old payment (best effort)
    if (order.mp_payment_id) {
      try {
        await fetch(`${MP_PAYMENTS_URL}/${order.mp_payment_id}`, {
          method: "PUT",
          headers: {
            Authorization: `Bearer ${sellerAccessToken}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({ status: "cancelled" }),
        });
      } catch (cancelErr) {
        console.error("Erro ao cancelar pagamento anterior (non-blocking):", cancelErr);
      }
    }

    // 6. Calculate marketplace fee (replicates mp-process-payment logic exactly)
    const { data: feePercentData, error: feeError } = feeResult;
    if (feeError || feePercentData === null || feePercentData === undefined) {
      return jsonResponse({ error: "Falha ao obter configuração de taxa do vendedor" }, 500);
    }
    const feeRate = Number(feePercentData) / 100;
    const shippingCost = Number(order.shipping_cost) || 0;
    const totalAmount = Number(order.total_amount);
    const platformSubsidy = Number(order.platform_subsidy || 0);
    const sellerSubsidy = Number(order.seller_subsidy || 0);

    let platformFeeBase: number;
    if (sellerSubsidy > 0 && platformSubsidy === 0) {
      // Seller coupon: fee on original subtotal
      platformFeeBase = Number(order.subtotal) * feeRate;
    } else {
      // Platform coupon, 50/50, or no coupon
      const productSubtotal = totalAmount - shippingCost;
      platformFeeBase = Math.max(0, productSubtotal * feeRate - platformSubsidy);
    }
    const rawFee = shippingCost + platformFeeBase;
    const marketplaceFee = parseFloat(Math.min(rawFee, totalAmount - 0.01).toFixed(2));

    // 7. Fetch buyer email + CPF (CPF is required for PIX by Mercado Pago)
    const { data: buyer } = await supabaseAdmin
      .from("users")
      .select("email, cpf")
      .eq("id", order.user_id)
      .single();

    if (!buyer?.email) {
      return jsonResponse({ error: "Email do comprador não encontrado" }, 400);
    }
    if (!buyer?.cpf) {
      return jsonResponse({ error: "CPF do comprador não encontrado" }, 400);
    }

    // 8. Create new PIX payment
    const newRegenCount = order.pix_regeneration_count + 1;
    const idempotencyKey = `${order_id}-pix-${newRegenCount}`;
    const expiresAt = new Date(Date.now() + 60 * 60 * 1000).toISOString();

    const notificationUrl = Deno.env.get("MP_WEBHOOK_URL");

    const paymentPayload = {
      transaction_amount: totalAmount,
      application_fee: marketplaceFee,
      description: `Compra na Modify — Pedido #${order_id.substring(0, 8)}`,
      external_reference: order_id,
      payment_method_id: "pix",
      date_of_expiration: expiresAt,
      ...(notificationUrl ? { notification_url: notificationUrl } : {}),
      payer: {
        email: buyer.email,
        identification: { type: "CPF", number: buyer.cpf.replace(/\D/g, "") },
      },
    };

    const mpResponse = await fetch(MP_PAYMENTS_URL, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${sellerAccessToken}`,
        "Content-Type": "application/json",
        "X-Idempotency-Key": idempotencyKey,
      },
      body: JSON.stringify(paymentPayload),
    });

    const mpData = await mpResponse.json() as {
      id?: number;
      status?: string;
      point_of_interaction?: {
        transaction_data?: {
          qr_code?: string;
          qr_code_base64?: string;
          ticket_url?: string;
        };
      };
      message?: string;
      error?: string;
    };

    if (!mpResponse.ok || !mpData.point_of_interaction?.transaction_data) {
      console.error("Erro MP regenerate:", mpData);
      return jsonResponse({ error: mpData.message || "Erro ao gerar novo PIX" }, 422);
    }

    const txData = mpData.point_of_interaction.transaction_data;

    // 9. Update order with new PIX data
    const { error: updateErr } = await supabaseAdmin
      .from("orders")
      .update({
        mp_payment_id: String(mpData.id),
        pix_qr_code: txData.qr_code,
        pix_qr_code_base64: txData.qr_code_base64,
        pix_ticket_url: txData.ticket_url,
        pix_expires_at: expiresAt,
        pix_regeneration_count: newRegenCount,
        payment_status: "PENDING",
        status: "PENDING_PAYMENT",
        updated_at: new Date().toISOString(),
      })
      .eq("id", order_id);

    if (updateErr) {
      console.error("Erro ao atualizar pedido:", updateErr);
    }

    console.log(`PIX regenerado para pedido ${order_id} (tentativa ${newRegenCount})`);

    return jsonResponse({
      success: true,
      qr_code: txData.qr_code,
      qr_code_base64: txData.qr_code_base64,
      ticket_url: txData.ticket_url,
      expires_at: expiresAt,
      regenerations_remaining: MAX_REGENERATIONS - newRegenCount,
    }, 200);

  } catch (error) {
    console.error("Erro em mp-regenerate-pix:", error);
    return jsonResponse({ error: "Erro interno" }, 500);
  }
});
```

- [ ] **Step 2: Deploy**

```bash
supabase functions deploy mp-regenerate-pix
```

- [ ] **Step 3: Commit**

```bash
git add supabase/functions/mp-regenerate-pix/index.ts
git commit -m "feat(pix): add mp-regenerate-pix edge function for PIX renewal"
```

---

## Task 9: Edge Function — mp-webhook

**Files:**
- Create: `supabase/functions/mp-webhook/index.ts`

- [ ] **Step 1: Create the Edge Function**

```typescript
/**
 * Edge Function: mp-webhook
 * Receives Mercado Pago payment notifications (IPN/webhooks).
 * Handles: payment approved (PIX paid async), payment cancelled (PIX expired).
 * Security: validates x-signature HMAC + fetches payment from MP API as authoritative source.
 */

import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "npm:@supabase/supabase-js@2";

const MP_PAYMENTS_URL = "https://api.mercadopago.com/v1/payments";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Content-Type": "application/json",
};

function jsonResponse(body: object, status: number) {
  return new Response(JSON.stringify(body), { status, headers: corsHeaders });
}

/**
 * Validate Mercado Pago webhook x-signature header.
 * Format: ts=<timestamp>,v1=<hmac>
 * HMAC-SHA256 of: "id:{data.id};request-id:{x-request-id};ts:{ts};"
 */
async function validateSignature(req: Request, dataId: string): Promise<boolean> {
  const secret = Deno.env.get("MP_WEBHOOK_SECRET");
  if (!secret) {
    console.warn("MP_WEBHOOK_SECRET não configurado — pulando validação de assinatura");
    return true; // Allow if not configured (dev environment)
  }

  const signature = req.headers.get("x-signature");
  const requestId = req.headers.get("x-request-id");
  if (!signature || !requestId) return false;

  const parts = Object.fromEntries(
    signature.split(",").map((p) => {
      const [k, v] = p.split("=");
      return [k.trim(), v.trim()];
    })
  );

  const ts = parts["ts"];
  const v1 = parts["v1"];
  if (!ts || !v1) return false;

  const manifest = `id:${dataId};request-id:${requestId};ts:${ts};`;
  const encoder = new TextEncoder();
  const key = await crypto.subtle.importKey(
    "raw",
    encoder.encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  const sig = await crypto.subtle.sign("HMAC", key, encoder.encode(manifest));
  const computed = Array.from(new Uint8Array(sig))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");

  return computed === v1;
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") return jsonResponse({ error: "Method not allowed" }, 405);

  try {
    const body = await req.json() as {
      action?: string;
      type?: string;
      data?: { id?: string };
    };

    const action = body.action ?? body.type ?? "";
    const paymentIdStr = body.data?.id;

    // Only handle payment.updated
    if (action !== "payment.updated" || !paymentIdStr) {
      return jsonResponse({ received: true }, 200);
    }

    // Validate HMAC signature
    const validSig = await validateSignature(req, paymentIdStr);
    if (!validSig) {
      console.error("Webhook signature inválida");
      return jsonResponse({ error: "Invalid signature" }, 401);
    }

    const supabaseAdmin = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
    );

    // Find order by mp_payment_id
    const { data: order, error: orderErr } = await supabaseAdmin
      .from("orders")
      .select("id, seller_id, user_id, mp_payment_id, payment_status, order_number, total_amount, pix_access_token")
      .eq("mp_payment_id", paymentIdStr)
      .single();

    if (orderErr || !order) {
      // No order found — either stale payment after regeneration, or unrelated payment
      console.log(`Pedido não encontrado para mp_payment_id=${paymentIdStr} — pode ser pagamento stale após regeneração`);
      return jsonResponse({ received: true }, 200);
    }

    // Guard: already processed
    if (order.payment_status === "PAID") {
      console.log(`Pedido ${order.id} já está PAID — ignorando webhook`);
      return jsonResponse({ received: true }, 200);
    }

    // Get seller credentials to fetch payment from MP API
    const encKey = Deno.env.get("TOKENS_ENCRYPTION_KEY");
    if (!encKey) {
      console.error("TOKENS_ENCRYPTION_KEY não configurada");
      return jsonResponse({ received: true }, 200);
    }

    const { data: credentials } = await supabaseAdmin.rpc("get_decrypted_mp_credentials", {
      p_seller_id: order.seller_id,
      p_key: encKey,
    });

    const sellerAccessToken = (credentials?.[0] as { mp_access_token?: string })?.mp_access_token;
    if (!sellerAccessToken) {
      console.error(`Credenciais do vendedor ${order.seller_id} não encontradas`);
      return jsonResponse({ received: true }, 200);
    }

    // Fetch authoritative payment status from MP
    const mpRes = await fetch(`${MP_PAYMENTS_URL}/${paymentIdStr}`, {
      headers: { Authorization: `Bearer ${sellerAccessToken}` },
    });

    if (!mpRes.ok) {
      console.error(`Erro ao buscar pagamento ${paymentIdStr} no MP: ${mpRes.status}`);
      return jsonResponse({ received: true }, 200);
    }

    const mpPayment = await mpRes.json() as {
      status: string;
      status_detail?: string;
    };

    console.log(`Webhook: payment ${paymentIdStr} status=${mpPayment.status} detail=${mpPayment.status_detail}`);

    const appUrl = Deno.env.get("VITE_APP_URL") || Deno.env.get("APP_URL") || "https://www.modifybr.com.br";

    if (mpPayment.status === "approved") {
      // PIX was paid! Update order
      await supabaseAdmin
        .from("orders")
        .update({
          payment_status: "PAID",
          status: "PAYMENT_CONFIRMED",
          updated_at: new Date().toISOString(),
        })
        .eq("id", order.id);

      console.log(`Pedido ${order.id} confirmado via webhook PIX`);

      // Send confirmation emails — invoke existing notify-seller-new-sale
      try {
        await supabaseAdmin.functions.invoke("notify-seller-new-sale", {
          body: {
            type: "UPDATE",
            table: "orders",
            record: { id: order.id, seller_id: order.seller_id, payment_status: "PAID", status: "PAYMENT_CONFIRMED" },
            old_record: { payment_status: "PENDING" },
          },
        });
      } catch (e) {
        console.error("Erro ao notificar vendedor:", e);
      }

      // Send buyer confirmation email
      try {
        const { data: buyer } = await supabaseAdmin
          .from("users")
          .select("full_name, email")
          .eq("id", order.user_id)
          .single();

        if (buyer?.email) {
          const { data: sellerProfile } = await supabaseAdmin
            .from("seller_profiles")
            .select("store_name")
            .eq("id", order.seller_id)
            .single();

          const esc = (s: string) => String(s ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
          const nome = buyer.full_name || "Cliente";
          const numPedido = order.order_number;
          const marca = sellerProfile?.store_name || "Modify";
          const valor = Number(order.total_amount).toFixed(2).replace(".", ",");

          const html = `<!DOCTYPE html><html lang="pt-BR"><head><meta charset="utf-8"><title>Pedido Confirmado</title><style>body{font-family:Arial,sans-serif;line-height:1.6;color:#333;margin:0}.container{max-width:600px;margin:0 auto;padding:20px}.header{background:#FAFAFA;padding:24px;text-align:center;border-radius:8px 8px 0 0}.content{padding:30px;background:#f9f9f9;border:1px solid #eee;border-top:4px solid #e6a57e}.footer{text-align:center;padding:20px;color:#666;font-size:14px}</style></head><body><div class="container"><div class="header"><p style="font-size:18px;font-weight:600;margin:0;">Pedido Confirmado!</p></div><div class="content"><h2>Olá, ${esc(nome)}!</h2><p>Seu pagamento PIX foi confirmado. O pedido <strong>#${esc(numPedido)}</strong> da <strong>${esc(marca)}</strong> está sendo preparado.</p><div style="background:#e5e7eb;padding:15px;border-radius:6px;margin:16px 0;"><p><strong>Pedido:</strong> #${esc(numPedido)}</p><p><strong>Valor:</strong> R$ ${esc(valor)}</p></div></div><div class="footer"><p>© ${new Date().getFullYear()} Modify</p></div></div></body></html>`;
          const text = `Olá, ${nome}! Seu pagamento PIX foi confirmado. Pedido #${numPedido} da ${marca} está sendo preparado. Valor: R$ ${valor}. Equipe Modify`;

          await supabaseAdmin.functions.invoke("send-email", {
            body: { to: buyer.email, subject: `Pedido #${numPedido} confirmado!`, html, text },
          });
        }
      } catch (e) {
        console.error("Erro ao enviar email de confirmação:", e);
      }

    } else if (mpPayment.status === "cancelled") {
      // PIX expired
      await supabaseAdmin
        .from("orders")
        .update({
          payment_status: "FAILED",
          updated_at: new Date().toISOString(),
        })
        .eq("id", order.id);

      console.log(`Pedido ${order.id} PIX expirado via webhook`);

      // Send PIX expired email
      try {
        const { data: buyer } = await supabaseAdmin
          .from("users")
          .select("full_name, email")
          .eq("id", order.user_id)
          .single();

        if (buyer?.email) {
          const esc = (s: string) => String(s ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
          const nome = buyer.full_name || "Cliente";
          const numPedido = order.order_number;
          const valor = Number(order.total_amount).toFixed(2).replace(".", ",");
          const pixPageUrl = `${appUrl}/pedido/${order.id}/pix?token=${order.pix_access_token}`;

          const html = `<!DOCTYPE html><html lang="pt-BR"><head><meta charset="utf-8"><title>PIX Expirado</title><style>body{font-family:Arial,sans-serif;line-height:1.6;color:#333;margin:0}.container{max-width:600px;margin:0 auto;padding:20px}.header{background:#FAFAFA;padding:24px;text-align:center;border-radius:8px 8px 0 0}.content{padding:30px;background:#f9f9f9;border:1px solid #eee;border-top:4px solid #e6a57e}.footer{text-align:center;padding:20px;color:#666;font-size:14px}</style></head><body><div class="container"><div class="header"><p style="font-size:18px;font-weight:600;margin:0;">PIX Expirado</p><p style="color:#666;margin:4px 0 0;">Pedido #${esc(numPedido)}</p></div><div class="content"><h2>Olá, ${esc(nome)}!</h2><p>O prazo do PIX para o pedido <strong>#${esc(numPedido)}</strong> no valor de <strong>R$ ${esc(valor)}</strong> expirou.</p><p>Mas não se preocupe! Você pode gerar um novo código PIX e finalizar sua compra.</p><div style="text-align:center;margin:28px 0;"><a href="${esc(pixPageUrl)}" style="display:inline-block;background:#e6a57e;color:white !important;padding:14px 28px;text-decoration:none;border-radius:6px;font-weight:600;">Gerar novo PIX</a></div><p style="color:#666;font-size:14px;">Se já pagou por outro meio, desconsidere este email.</p></div><div class="footer"><p>© ${new Date().getFullYear()} Modify</p></div></div></body></html>`;
          const text = `Olá, ${nome}! O prazo do PIX para o pedido #${numPedido} (R$ ${valor}) expirou. Gere um novo PIX: ${pixPageUrl}. Equipe Modify`;

          await supabaseAdmin.functions.invoke("send-email", {
            body: { to: buyer.email, subject: `PIX Expirado — Pedido #${numPedido}`, html, text },
          });
        }
      } catch (e) {
        console.error("Erro ao enviar email PIX expirado:", e);
      }
    }

    return jsonResponse({ received: true }, 200);

  } catch (error) {
    console.error("Erro em mp-webhook:", error);
    // Always return 200 to prevent MP from retrying indefinitely
    return jsonResponse({ received: true }, 200);
  }
});
```

- [ ] **Step 2: Deploy**

```bash
supabase functions deploy mp-webhook
```

- [ ] **Step 3: Commit**

```bash
git add supabase/functions/mp-webhook/index.ts
git commit -m "feat(pix): add mp-webhook edge function for MP payment notifications"
```

---

## Task 10: Configuration — env vars

**Files:**
- Modify: `.env.example`

- [ ] **Step 1: Add env vars to .env.example**

Add:
```
# Mercado Pago Webhook
MP_WEBHOOK_URL=https://<project-ref>.supabase.co/functions/v1/mp-webhook
MP_WEBHOOK_SECRET=your_webhook_secret_here
```

- [ ] **Step 2: Commit**

```bash
git add .env.example
git commit -m "docs: add MP_WEBHOOK_URL and MP_WEBHOOK_SECRET to .env.example"
```

---

## Task 11: Final verification

- [ ] **Step 1: Full build**

```bash
npm run build
```

- [ ] **Step 2: Run existing tests**

```bash
npm run test
```

- [ ] **Step 3: Manual test checklist**

1. Create a test order with PIX payment → verify email is sent with QR code
2. Open `/pedido/{orderId}/pix?token={token}` → verify page shows QR + countdown
3. Wait for PIX to expire → verify expired state shows "Gerar novo PIX"
4. Click "Gerar novo PIX" → verify new QR code appears with fresh countdown
5. Verify invalid token → shows 404 page
6. Verify already-paid order → shows success message
