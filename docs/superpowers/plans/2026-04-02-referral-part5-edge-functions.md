# Referral Edge Functions — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Create the `referral-commission` and `referral-cron` edge functions, trigger commission via database trigger on PAID, remove the frontend commission call, and set up pg_cron for quarantine release.

**Architecture:** `referral-commission` is triggered by a Postgres trigger on `orders` when `payment_status` changes to `PAID` and `referral_code` is set (via pg_net HTTP call). No changes to MP webhooks. `referral-cron` runs every 6h via pg_cron to release or cancel quarantined commissions. Both are self-contained Deno edge functions using service_role access.

**UPDATE:** Tasks 4-5 (webhook modifications) replaced with Task 4b (database trigger) — safer approach that doesn't touch payment-critical code.

**Tech Stack:** Deno, Supabase Edge Functions (JSR imports), Resend API (via `send-email` function), pg_cron

**Spec:** `docs/superpowers/specs/2026-04-02-referral-edge-functions-design.md`

---

### Task 1: Remove frontend referral-commission call from useCreateOrder

**Files:**
- Modify: `src/hooks/checkout/useCreateOrder.ts`

The frontend should NOT call `referral-commission` — that's now the payment webhook's job. But we keep: `referral_code` in the order insert, and localStorage cleanup.

- [ ] **Step 1: Remove the referral commission block**

In `src/hooks/checkout/useCreateOrder.ts`, remove lines 301-345 (the entire block "7. Trigger referral commission"). Replace with just the localStorage cleanup:

Find and replace:

```typescript
      // 7. Trigger referral commission (fire-and-forget)
      if (data.referralCode && data.referralAffiliateId) {
        console.log('🔗 Registrando comissão de referral...');

        const orderAmount = data.subtotal - data.discountAmount;

        supabase.functions
          .invoke('referral-commission', {
            body: {
              orderId: order.id,
              referralCode: data.referralCode,
              affiliateId: data.referralAffiliateId,
              orderAmount,
            },
          })
          .then(({ error: fnError }) => {
            if (fnError) {
              console.warn('⚠️ Erro ao chamar referral-commission (não bloqueia pedido):', fnError.message);
            } else {
              console.log('✅ Comissão de referral registrada');
            }
          });

        // Update referral_tracking with converted_order_id
        try {
          const visitorId = localStorage.getItem('modify_visitor_id');
          if (visitorId) {
            await supabase
              .from('referral_tracking')
              .update({ converted_order_id: order.id })
              .eq('referral_code', data.referralCode)
              .eq('visitor_id', visitorId)
              .is('converted_order_id', null);
          }
        } catch (trackErr) {
          console.warn('⚠️ Erro ao atualizar referral_tracking:', trackErr);
        }

        // Clear saved referral from localStorage
        try {
          localStorage.removeItem('modify_referral');
        } catch {
          // localStorage blocked
        }
      }
```

With:

```typescript
      // 7. Clear saved referral from localStorage (commission is handled by payment webhook)
      if (data.referralCode) {
        try {
          localStorage.removeItem('modify_referral');
        } catch {
          // localStorage blocked
        }
      }
```

- [ ] **Step 2: Verify lint**

Run: `npx eslint src/hooks/checkout/useCreateOrder.ts --no-error-on-unmatched-pattern`

- [ ] **Step 3: Commit**

```bash
git add src/hooks/checkout/useCreateOrder.ts
git commit -m "refactor(referral): move commission trigger from frontend to payment webhooks"
```

---

### Task 2: Create `referral-commission` edge function

**Files:**
- Create: `supabase/functions/referral-commission/index.ts`

This is the main commission calculation function. Called by payment webhooks after `PAID`.

- [ ] **Step 1: Create the edge function file**

Create `supabase/functions/referral-commission/index.ts`:

```typescript
/**
 * Edge Function: referral-commission
 * Called by mp-webhook and mp-process-payment after payment is confirmed (PAID).
 * Calculates affiliate commission, updates balances, checks tier promotion,
 * handles referrer milestones, and sends notification emails.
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

function formatBRL(value: number): string {
  return value.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
}

function escapeHtml(text: string): string {
  return String(text ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") return jsonResponse({ error: "Method not allowed" }, 405);

  const supabase = createClient(
    Deno.env.get("SUPABASE_URL")!,
    Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
  );

  try {
    const { orderId, orderNumber } = await req.json();
    if (!orderId) return jsonResponse({ error: "orderId required" }, 400);

    console.log(`[referral-commission] Processing order ${orderId}`);

    // 1. Fetch order
    const { data: order, error: orderErr } = await supabase
      .from("orders")
      .select("id, user_id, referral_code, subtotal, discount_amount, order_number")
      .eq("id", orderId)
      .single();

    if (orderErr || !order) {
      console.error("[referral-commission] Order not found:", orderErr);
      return jsonResponse({ error: "Order not found" }, 404);
    }

    if (!order.referral_code) {
      console.log("[referral-commission] No referral_code on order — skipping");
      return jsonResponse({ success: true, skipped: true }, 200);
    }

    // 2. Find referral code
    const { data: refCode } = await supabase
      .from("referral_codes")
      .select("id, affiliate_id")
      .eq("code", order.referral_code)
      .eq("is_active", true)
      .maybeSingle();

    if (!refCode) {
      console.warn("[referral-commission] Referral code not found or inactive:", order.referral_code);
      return jsonResponse({ success: true, skipped: true, reason: "code_not_found" }, 200);
    }

    // 3. Fetch affiliate profile with tier
    const { data: affiliate } = await supabase
      .from("affiliate_profiles")
      .select("id, user_id, type, status, tier_id, custom_commission_rate, total_sales_count, total_sales_amount, pending_balance")
      .eq("id", refCode.affiliate_id)
      .single();

    if (!affiliate || affiliate.status !== "approved") {
      console.warn("[referral-commission] Affiliate not approved:", refCode.affiliate_id);
      return jsonResponse({ success: true, skipped: true, reason: "not_approved" }, 200);
    }

    // 4. Block self-commission
    if (affiliate.user_id === order.user_id) {
      console.log("[referral-commission] Self-purchase blocked");
      return jsonResponse({ success: true, skipped: true, reason: "self_purchase" }, 200);
    }

    // 5. Idempotency check
    const { count: existingCount } = await supabase
      .from("affiliate_commissions")
      .select("id", { count: "exact", head: true })
      .eq("order_id", orderId);

    if (existingCount && existingCount > 0) {
      console.log("[referral-commission] Commission already exists for order:", orderId);
      return jsonResponse({ success: true, skipped: true, reason: "already_exists" }, 200);
    }

    // 6. Determine commission rate
    let commissionPercent: number;

    if (affiliate.custom_commission_rate !== null) {
      commissionPercent = Number(affiliate.custom_commission_rate);
    } else if (affiliate.tier_id) {
      const { data: tier } = await supabase
        .from("affiliate_tiers")
        .select("commission_percent")
        .eq("id", affiliate.tier_id)
        .single();
      commissionPercent = tier ? Number(tier.commission_percent) : 0;
    } else {
      commissionPercent = 0;
    }

    if (commissionPercent <= 0) {
      console.warn("[referral-commission] Commission rate is 0");
      return jsonResponse({ success: true, skipped: true, reason: "zero_rate" }, 200);
    }

    // 7. Calculate commission
    const orderAmount = Number(order.subtotal) - Number(order.discount_amount || 0);
    const commissionAmount = Math.round(orderAmount * (commissionPercent / 100) * 100) / 100;
    const quarantineUntil = new Date(Date.now() + 14 * 24 * 60 * 60 * 1000).toISOString();

    console.log(`[referral-commission] Rate: ${commissionPercent}%, Amount: ${commissionAmount}, Base: ${orderAmount}`);

    // 8. Insert commission
    const { error: insertErr } = await supabase
      .from("affiliate_commissions")
      .insert({
        affiliate_id: affiliate.id,
        order_id: orderId,
        order_amount: orderAmount,
        commission_percent: commissionPercent,
        commission_amount: commissionAmount,
        status: "pending",
        quarantine_until: quarantineUntil,
      });

    if (insertErr) {
      // UNIQUE constraint on order_id — another concurrent call already processed this
      if (insertErr.code === "23505") {
        console.log("[referral-commission] Duplicate insert (concurrent call) — skipping");
        return jsonResponse({ success: true, skipped: true, reason: "duplicate" }, 200);
      }
      console.error("[referral-commission] Insert error:", insertErr);
      return jsonResponse({ error: "Failed to insert commission" }, 500);
    }

    // 9. Update affiliate profile balances
    const newSalesCount = (affiliate.total_sales_count || 0) + 1;
    const newSalesAmount = Number(affiliate.total_sales_amount || 0) + orderAmount;
    const newPendingBalance = Number(affiliate.pending_balance || 0) + commissionAmount;

    await supabase
      .from("affiliate_profiles")
      .update({
        total_sales_count: newSalesCount,
        total_sales_amount: newSalesAmount,
        pending_balance: newPendingBalance,
      })
      .eq("id", affiliate.id);

    // 10. Update referral_tracking
    await supabase
      .from("referral_tracking")
      .update({ converted_order_id: orderId })
      .eq("referral_code", order.referral_code)
      .is("converted_order_id", null);

    // 11. Check tier promotion (only for affiliates without custom rate)
    if (affiliate.type === "affiliate" && affiliate.custom_commission_rate === null) {
      const { data: tiers } = await supabase
        .from("affiliate_tiers")
        .select("id, min_sales_count")
        .order("min_sales_count", { ascending: false });

      if (tiers) {
        for (const tier of tiers) {
          if (newSalesCount >= tier.min_sales_count) {
            if (tier.id !== affiliate.tier_id) {
              await supabase
                .from("affiliate_profiles")
                .update({ tier_id: tier.id })
                .eq("id", affiliate.id);
              console.log(`[referral-commission] Tier promoted to ${tier.id}`);
            }
            break;
          }
        }
      }
    }

    // 12. Check milestones (only for referrers)
    if (affiliate.type === "referrer") {
      // Count converted referrals (non-cancelled commissions)
      const { count: referralCount } = await supabase
        .from("affiliate_commissions")
        .select("id", { count: "exact", head: true })
        .eq("affiliate_id", affiliate.id)
        .neq("status", "cancelled");

      const totalReferrals = referralCount || 0;

      const { data: milestones } = await supabase
        .from("referral_milestones")
        .select("id, required_referrals, reward_discount_percent")
        .lte("required_referrals", totalReferrals)
        .order("required_referrals", { ascending: false });

      if (milestones) {
        for (const milestone of milestones) {
          // Check if already rewarded
          const { count: rewardCount } = await supabase
            .from("referral_milestone_rewards")
            .select("id", { count: "exact", head: true })
            .eq("affiliate_id", affiliate.id)
            .eq("milestone_id", milestone.id);

          if (rewardCount && rewardCount > 0) continue;

          // Generate milestone coupon
          const { data: userData } = await supabase
            .from("users")
            .select("name")
            .eq("id", affiliate.user_id)
            .maybeSingle();

          const prefix = (userData?.name || "USER")
            .toUpperCase()
            .normalize("NFD")
            .replace(/[\u0300-\u036f]/g, "")
            .replace(/[^A-Z0-9]/g, "")
            .slice(0, 4)
            .padEnd(4, "X");

          const digits = Math.floor(1000 + Math.random() * 9000).toString();
          const couponCode = `MILE-${prefix}${digits}`;
          const validUntil = new Date(Date.now() + 90 * 24 * 60 * 60 * 1000).toISOString();

          const { data: coupon, error: couponErr } = await supabase
            .from("coupons")
            .insert({
              code: couponCode,
              discount_type: "percentage",
              discount_value: milestone.reward_discount_percent,
              max_uses: 1,
              max_uses_per_user: 1,
              current_uses: 0,
              subsidy_type: "platform",
              is_active: true,
              is_public: false,
              valid_until: validUntil,
              applicable_to: "all",
            })
            .select("id")
            .single();

          if (couponErr || !coupon) {
            console.error("[referral-commission] Failed to create milestone coupon:", couponErr);
            continue;
          }

          await supabase
            .from("referral_milestone_rewards")
            .insert({
              affiliate_id: affiliate.id,
              milestone_id: milestone.id,
              coupon_id: coupon.id,
            });

          console.log(`[referral-commission] Milestone ${milestone.required_referrals} reached! Coupon: ${couponCode}`);

          // Send milestone email
          try {
            const { data: { user: affiliateUser } } = await supabase.auth.admin.getUserById(affiliate.user_id);
            if (affiliateUser?.email) {
              const appUrl = Deno.env.get("APP_URL") || "https://www.modifybr.com.br";
              const nome = escapeHtml(userData?.name?.split(" ")[0] || "Cliente");
              const pct = milestone.reward_discount_percent;

              const html = `<!DOCTYPE html><html lang="pt-BR"><head><meta charset="utf-8"><title>Cupom Ganho</title></head><body style="margin:0;padding:0;background:#f7f7f7;font-family:'Segoe UI',Roboto,Helvetica,Arial,sans-serif;"><table width="100%" cellpadding="0" cellspacing="0" style="background:#f7f7f7;padding:32px 0;"><tr><td align="center"><table width="600" cellpadding="0" cellspacing="0" style="background:#fff;border-radius:12px;overflow:hidden;box-shadow:0 2px 8px rgba(0,0,0,0.06);"><tr><td style="background:#e6a57e;padding:28px 32px;text-align:center;"><h1 style="margin:0;color:#fff;font-size:24px;">Modify</h1></td></tr><tr><td style="padding:32px;"><h2 style="color:#333;">Parabéns, ${nome}! 🎉</h2><p style="font-size:16px;color:#333;">Você atingiu <strong>${milestone.required_referrals} indicações</strong> e ganhou um cupom exclusivo!</p><div style="background:#f0fdf4;border:2px solid #22c55e;border-radius:12px;padding:24px;text-align:center;margin:24px 0;"><p style="margin:0 0 8px;font-size:14px;color:#666;">Seu cupom de <strong>${pct}% de desconto</strong>:</p><p style="margin:0;font-size:28px;font-weight:700;color:#22c55e;letter-spacing:2px;">${escapeHtml(couponCode)}</p><p style="margin:8px 0 0;font-size:13px;color:#999;">Válido por 90 dias · Uso único</p></div><div style="text-align:center;margin:24px 0;"><a href="${appUrl}" style="display:inline-block;background:#e6a57e;color:#fff;text-decoration:none;padding:14px 32px;border-radius:8px;font-size:16px;font-weight:600;">Usar meu cupom</a></div><p style="font-size:14px;color:#666;">Continue indicando e ganhe ainda mais cupons!</p></td></tr><tr><td style="padding:20px 32px;background:#fafafa;border-top:1px solid #eee;text-align:center;"><p style="margin:0;font-size:12px;color:#aaa;">Modify — Moda independente brasileira</p></td></tr></table></td></tr></table></body></html>`;
              const text = `Parabéns, ${userData?.name?.split(" ")[0] || "Cliente"}! Você atingiu ${milestone.required_referrals} indicações e ganhou um cupom de ${pct}% de desconto: ${couponCode}. Válido por 90 dias, uso único. Use em ${appUrl}`;

              await supabase.functions.invoke("send-email", {
                body: {
                  to: affiliateUser.email,
                  subject: `Parabéns! Você ganhou um cupom de ${pct}% de desconto! 🎉`,
                  html,
                  text,
                },
              });
            }
          } catch (emailErr) {
            console.error("[referral-commission] Milestone email error:", emailErr);
          }

          break; // Only reward the highest unmet milestone per order
        }
      }
    }

    // 13. Send sale attributed email to affiliate
    try {
      const { data: { user: affiliateUser } } = await supabase.auth.admin.getUserById(affiliate.user_id);
      if (affiliateUser?.email) {
        const { data: userData } = await supabase
          .from("users")
          .select("name")
          .eq("id", affiliate.user_id)
          .maybeSingle();

        const appUrl = Deno.env.get("APP_URL") || "https://www.modifybr.com.br";
        const nome = escapeHtml(userData?.name?.split(" ")[0] || "Afiliado");
        const displayOrder = escapeHtml(order.order_number || orderId.substring(0, 8));
        const releaseDate = new Date(quarantineUntil).toLocaleDateString("pt-BR", { timeZone: "America/Sao_Paulo" });

        const html = `<!DOCTYPE html><html lang="pt-BR"><head><meta charset="utf-8"><title>Venda Atribuída</title></head><body style="margin:0;padding:0;background:#f7f7f7;font-family:'Segoe UI',Roboto,Helvetica,Arial,sans-serif;"><table width="100%" cellpadding="0" cellspacing="0" style="background:#f7f7f7;padding:32px 0;"><tr><td align="center"><table width="600" cellpadding="0" cellspacing="0" style="background:#fff;border-radius:12px;overflow:hidden;box-shadow:0 2px 8px rgba(0,0,0,0.06);"><tr><td style="background:#e6a57e;padding:28px 32px;text-align:center;"><h1 style="margin:0;color:#fff;font-size:24px;">Modify</h1></td></tr><tr><td style="padding:32px;"><h2 style="color:#333;">Nova venda atribuída! 🎉</h2><p style="font-size:16px;color:#333;">Olá, ${nome}! Uma compra foi feita usando seu código e uma comissão foi registrada.</p><div style="background:#f5f5f5;border-radius:8px;padding:20px;margin:24px 0;"><table width="100%" cellpadding="8" cellspacing="0"><tr><td style="color:#666;">Pedido</td><td style="text-align:right;font-weight:600;">#${displayOrder}</td></tr><tr><td style="color:#666;">Valor base</td><td style="text-align:right;font-weight:600;">${escapeHtml(formatBRL(orderAmount))}</td></tr><tr><td style="color:#666;">Comissão (${commissionPercent}%)</td><td style="text-align:right;font-weight:700;color:#22c55e;font-size:18px;">${escapeHtml(formatBRL(commissionAmount))}</td></tr><tr><td style="color:#666;">Liberação</td><td style="text-align:right;font-weight:600;">${escapeHtml(releaseDate)}</td></tr><tr><td style="color:#666;">Saldo pendente</td><td style="text-align:right;font-weight:600;">${escapeHtml(formatBRL(newPendingBalance))}</td></tr></table></div><div style="text-align:center;margin:24px 0;"><a href="${appUrl}/conta/afiliado" style="display:inline-block;background:#e6a57e;color:#fff;text-decoration:none;padding:14px 32px;border-radius:8px;font-size:16px;font-weight:600;">Ver meu painel</a></div><p style="font-size:13px;color:#999;">A comissão ficará pendente por 14 dias. Após esse período, será liberada para saque.</p></td></tr><tr><td style="padding:20px 32px;background:#fafafa;border-top:1px solid #eee;text-align:center;"><p style="margin:0;font-size:12px;color:#aaa;">Modify — Moda independente brasileira</p></td></tr></table></td></tr></table></body></html>`;
        const text = `Olá, ${userData?.name?.split(" ")[0] || "Afiliado"}! Nova venda atribuída! Pedido #${order.order_number || orderId.substring(0, 8)}, comissão de ${formatBRL(commissionAmount)} (${commissionPercent}%). Liberação em ${releaseDate}. Saldo pendente: ${formatBRL(newPendingBalance)}. Acesse: ${appUrl}/conta/afiliado`;

        await supabase.functions.invoke("send-email", {
          body: {
            to: affiliateUser.email,
            subject: `Nova venda atribuída! Comissão de ${formatBRL(commissionAmount)} 🎉`,
            html,
            text,
          },
        });

        console.log("[referral-commission] Sale email sent to:", affiliateUser.email);
      }
    } catch (emailErr) {
      console.error("[referral-commission] Sale email error:", emailErr);
    }

    console.log(`[referral-commission] Done. Commission: ${commissionAmount} for affiliate ${affiliate.id}`);
    return jsonResponse({
      success: true,
      commission_amount: commissionAmount,
      commission_percent: commissionPercent,
      affiliate_id: affiliate.id,
    }, 200);

  } catch (error) {
    console.error("[referral-commission] Unexpected error:", error);
    return jsonResponse({ error: error instanceof Error ? error.message : "Internal error" }, 500);
  }
});
```

- [ ] **Step 2: Commit**

```bash
git add supabase/functions/referral-commission/index.ts
git commit -m "feat(referral): add referral-commission edge function"
```

---

### Task 3: Create `referral-cron` edge function

**Files:**
- Create: `supabase/functions/referral-cron/index.ts`

Runs every 6h via pg_cron. Releases or cancels quarantined commissions.

- [ ] **Step 1: Create the edge function file**

Create `supabase/functions/referral-cron/index.ts`:

```typescript
/**
 * Edge Function: referral-cron
 * Runs every 6h via pg_cron.
 * Releases commissions past quarantine period (14 days).
 * Cancels commissions for cancelled/refunded orders.
 * Sends notification email when commission is released.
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

function formatBRL(value: number): string {
  return value.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
}

function escapeHtml(text: string): string {
  return String(text ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") return jsonResponse({ error: "Method not allowed" }, 405);

  const supabase = createClient(
    Deno.env.get("SUPABASE_URL")!,
    Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
  );

  try {
    console.log("[referral-cron] Starting quarantine release check...");

    // Fetch pending commissions past quarantine
    const now = new Date().toISOString();
    const { data: commissions, error: fetchErr } = await supabase
      .from("affiliate_commissions")
      .select("id, affiliate_id, order_id, commission_amount")
      .eq("status", "pending")
      .lte("quarantine_until", now);

    if (fetchErr) {
      console.error("[referral-cron] Fetch error:", fetchErr);
      return jsonResponse({ error: "Failed to fetch commissions" }, 500);
    }

    if (!commissions || commissions.length === 0) {
      console.log("[referral-cron] No commissions to process");
      return jsonResponse({ success: true, released: 0, cancelled: 0 }, 200);
    }

    console.log(`[referral-cron] Processing ${commissions.length} commissions`);

    let released = 0;
    let cancelled = 0;

    for (const commission of commissions) {
      // Check order status
      const { data: order } = await supabase
        .from("orders")
        .select("status, payment_status")
        .eq("id", commission.order_id)
        .single();

      if (!order) {
        console.warn(`[referral-cron] Order ${commission.order_id} not found — skipping`);
        continue;
      }

      const isCancelled = order.status === "CANCELLED" || order.payment_status === "REFUNDED";
      const amount = Number(commission.commission_amount);

      if (isCancelled) {
        // Cancel commission
        await supabase
          .from("affiliate_commissions")
          .update({ status: "cancelled" })
          .eq("id", commission.id);

        // Debit pending_balance
        const { data: profile } = await supabase
          .from("affiliate_profiles")
          .select("pending_balance")
          .eq("id", commission.affiliate_id)
          .single();

        if (profile) {
          const newPending = Math.max(0, Number(profile.pending_balance) - amount);
          await supabase
            .from("affiliate_profiles")
            .update({ pending_balance: newPending })
            .eq("id", commission.affiliate_id);
        }

        cancelled++;
        console.log(`[referral-cron] Cancelled commission ${commission.id} (order ${order.status}/${order.payment_status})`);
      } else {
        // Release commission: pending → available, move pending_balance → balance
        await supabase
          .from("affiliate_commissions")
          .update({ status: "available" })
          .eq("id", commission.id);

        const { data: profile } = await supabase
          .from("affiliate_profiles")
          .select("balance, pending_balance, user_id")
          .eq("id", commission.affiliate_id)
          .single();

        if (profile) {
          const newBalance = Number(profile.balance) + amount;
          const newPending = Math.max(0, Number(profile.pending_balance) - amount);

          await supabase
            .from("affiliate_profiles")
            .update({ balance: newBalance, pending_balance: newPending })
            .eq("id", commission.affiliate_id);

          // Send release email
          try {
            const { data: { user: affiliateUser } } = await supabase.auth.admin.getUserById(profile.user_id);
            if (affiliateUser?.email) {
              const { data: userData } = await supabase
                .from("users")
                .select("name")
                .eq("id", profile.user_id)
                .maybeSingle();

              const appUrl = Deno.env.get("APP_URL") || "https://www.modifybr.com.br";
              const nome = escapeHtml(userData?.name?.split(" ")[0] || "Afiliado");

              const html = `<!DOCTYPE html><html lang="pt-BR"><head><meta charset="utf-8"><title>Comissão Liberada</title></head><body style="margin:0;padding:0;background:#f7f7f7;font-family:'Segoe UI',Roboto,Helvetica,Arial,sans-serif;"><table width="100%" cellpadding="0" cellspacing="0" style="background:#f7f7f7;padding:32px 0;"><tr><td align="center"><table width="600" cellpadding="0" cellspacing="0" style="background:#fff;border-radius:12px;overflow:hidden;box-shadow:0 2px 8px rgba(0,0,0,0.06);"><tr><td style="background:#e6a57e;padding:28px 32px;text-align:center;"><h1 style="margin:0;color:#fff;font-size:24px;">Modify</h1></td></tr><tr><td style="padding:32px;"><h2 style="color:#333;">Comissão liberada! 💰</h2><p style="font-size:16px;color:#333;">Olá, ${nome}! Uma comissão foi liberada e está disponível para saque.</p><div style="background:#f0fdf4;border:2px solid #22c55e;border-radius:12px;padding:24px;text-align:center;margin:24px 0;"><p style="margin:0 0 8px;font-size:14px;color:#666;">Valor liberado</p><p style="margin:0;font-size:32px;font-weight:700;color:#22c55e;">${escapeHtml(formatBRL(amount))}</p></div><div style="background:#f5f5f5;border-radius:8px;padding:16px;margin:16px 0;text-align:center;"><p style="margin:0;font-size:14px;color:#666;">Saldo disponível para saque</p><p style="margin:4px 0 0;font-size:24px;font-weight:700;color:#333;">${escapeHtml(formatBRL(newBalance))}</p></div><div style="text-align:center;margin:24px 0;"><a href="${appUrl}/conta/afiliado/saques" style="display:inline-block;background:#e6a57e;color:#fff;text-decoration:none;padding:14px 32px;border-radius:8px;font-size:16px;font-weight:600;">Solicitar saque</a></div></td></tr><tr><td style="padding:20px 32px;background:#fafafa;border-top:1px solid #eee;text-align:center;"><p style="margin:0;font-size:12px;color:#aaa;">Modify — Moda independente brasileira</p></td></tr></table></td></tr></table></body></html>`;
              const text = `Olá, ${userData?.name?.split(" ")[0] || "Afiliado"}! Comissão de ${formatBRL(amount)} liberada! Saldo disponível: ${formatBRL(newBalance)}. Solicite seu saque em ${appUrl}/conta/afiliado/saques`;

              await supabase.functions.invoke("send-email", {
                body: {
                  to: affiliateUser.email,
                  subject: `Comissão de ${formatBRL(amount)} liberada! 💰`,
                  html,
                  text,
                },
              });
            }
          } catch (emailErr) {
            console.error("[referral-cron] Release email error:", emailErr);
          }
        }

        released++;
        console.log(`[referral-cron] Released commission ${commission.id}: ${formatBRL(amount)}`);
      }
    }

    console.log(`[referral-cron] Done. Released: ${released}, Cancelled: ${cancelled}`);
    return jsonResponse({ success: true, released, cancelled }, 200);

  } catch (error) {
    console.error("[referral-cron] Unexpected error:", error);
    return jsonResponse({ error: error instanceof Error ? error.message : "Internal error" }, 500);
  }
});
```

- [ ] **Step 2: Commit**

```bash
git add supabase/functions/referral-cron/index.ts
git commit -m "feat(referral): add referral-cron edge function for quarantine release"
```

---

### Task 4: Modify `mp-webhook` to call `referral-commission`

**Files:**
- Modify: `supabase/functions/mp-webhook/index.ts`

Add the referral-commission call after payment is confirmed (after `notify-seller-new-sale` call).

- [ ] **Step 1: Add referral-commission call after the notify-seller-new-sale block**

In `supabase/functions/mp-webhook/index.ts`, find the block after `notify-seller-new-sale` invocation (inside the `if (mpPayment.status === "approved")` block). After the `catch (e) { console.error("Erro ao notificar vendedor:", e); }` block, add:

```typescript
      // Referral commission (non-blocking)
      try {
        await supabaseAdmin.functions.invoke("referral-commission", {
          body: { orderId: order.id, orderNumber: order.order_number },
        });
      } catch (e) {
        console.error("[mp-webhook] Erro referral-commission:", e);
      }
```

This goes right after the `notify-seller-new-sale` try/catch block and before the buyer email try/catch block.

- [ ] **Step 2: Commit**

```bash
git add supabase/functions/mp-webhook/index.ts
git commit -m "feat(referral): hook referral-commission into mp-webhook (PIX)"
```

---

### Task 5: Modify `mp-process-payment` to call `referral-commission`

**Files:**
- Modify: `supabase/functions/mp-process-payment/index.ts`

Add the referral-commission call after order is updated to PAID for card payments.

- [ ] **Step 1: Add referral-commission call after order update**

In `supabase/functions/mp-process-payment/index.ts`, find the block where the order is updated after successful payment (the `await supabaseAdmin.from("orders").update(...)` block that sets `payment_status`). After the `if (updateError)` check, add:

```typescript
    // Referral commission (non-blocking, only if approved)
    if (paymentStatus === "approved") {
      try {
        await supabaseAdmin.functions.invoke("referral-commission", {
          body: { orderId: order_id, orderNumber: order.order_number },
        });
      } catch (e) {
        console.error("[mp-process-payment] Erro referral-commission:", e);
      }
    }
```

Note: We need the order_number. The current `order` select doesn't include it. Update the select to include `order_number`:

Find:
```typescript
      .select("id, seller_id, total_amount, subtotal, shipping_cost, discount_amount, payment_status, coupon_code, platform_subsidy, seller_subsidy")
```

Replace with:
```typescript
      .select("id, seller_id, total_amount, subtotal, shipping_cost, discount_amount, payment_status, coupon_code, platform_subsidy, seller_subsidy, order_number")
```

- [ ] **Step 2: Commit**

```bash
git add supabase/functions/mp-process-payment/index.ts
git commit -m "feat(referral): hook referral-commission into mp-process-payment (card)"
```

---

### Task 6: Create pg_cron migration for referral-cron

**Files:**
- Create: `supabase/migrations/20260402100000_referral_cron_schedule.sql`

- [ ] **Step 1: Create migration file**

```sql
-- =====================================================
-- Schedule referral-cron to run every 6 hours
-- Releases commissions past 14-day quarantine
-- =====================================================

-- Enable pg_cron and pg_net extensions (if not already enabled)
CREATE EXTENSION IF NOT EXISTS pg_cron;
CREATE EXTENSION IF NOT EXISTS pg_net;

-- Schedule the cron job
SELECT cron.schedule(
  'referral-quarantine-release',
  '0 */6 * * *',
  $$SELECT net.http_post(
    url := 'https://ubbihsxoyvkprmtaqile.supabase.co/functions/v1/referral-cron',
    headers := jsonb_build_object(
      'Authorization', 'Bearer ' || current_setting('supabase.service_role_key'),
      'Content-Type', 'application/json'
    ),
    body := '{}'::jsonb
  )$$
);
```

- [ ] **Step 2: Commit**

```bash
git add supabase/migrations/20260402100000_referral_cron_schedule.sql
git commit -m "feat(referral): add pg_cron schedule for referral-cron (every 6h)"
```

---

### Task 7: Verify build and lint

**Files:** None (verification only)

- [ ] **Step 1: Lint changed frontend file**

Run: `npx eslint src/hooks/checkout/useCreateOrder.ts --no-error-on-unmatched-pattern`
Expected: No new errors.

- [ ] **Step 2: Run build**

Run: `npm run build`
Expected: Build succeeds.

- [ ] **Step 3: Run tests**

Run: `npm run test`
Expected: No regressions (same pre-existing failures only).
