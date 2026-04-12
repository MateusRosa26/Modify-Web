/**
 * Edge Function: referral-commission
 * Called by mp-webhook and mp-process-payment after payment is confirmed (PAID).
 *
 * Two exclusive paths:
 *   1. AFFILIATE PATH — referrer is an approved affiliate → cashback commission
 *   2. CLIENT REFERRAL PATH — referrer is a regular client → milestone coupons
 */

import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient, SupabaseClient } from "npm:@supabase/supabase-js@2";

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

// ─── CLIENT REFERRAL PATH ───────────────────────────────────────────────────

async function handleClientReferral(
  supabase: SupabaseClient,
  referrerId: string,
  orderId: string,
): Promise<{ success: boolean; milestones_awarded: number }> {
  console.log(`[referral-commission][client] Processing client referral for referrer ${referrerId}`);

  // 1. Increment referral_count atomically
  const { data: referrer, error: incErr } = await supabase
    .rpc("increment_field", { row_id: referrerId, table_name: "users", field_name: "referral_count", increment_by: 1 })
    .single();

  // Fallback: if RPC doesn't exist, do manual increment
  if (incErr) {
    console.warn("[referral-commission][client] RPC increment_field failed, using manual update:", incErr.message);
    const { data: currentUser } = await supabase
      .from("users")
      .select("referral_count")
      .eq("id", referrerId)
      .single();

    const currentCount = currentUser?.referral_count ?? 0;
    await supabase
      .from("users")
      .update({ referral_count: currentCount + 1 })
      .eq("id", referrerId);
  }

  // 2. Re-fetch the updated referral_count
  const { data: updatedReferrer } = await supabase
    .from("users")
    .select("referral_count, first_name")
    .eq("id", referrerId)
    .single();

  const totalReferrals = updatedReferrer?.referral_count ?? 1;
  console.log(`[referral-commission][client] Referrer now has ${totalReferrals} referrals`);

  // 3. Fetch all milestones the referrer qualifies for
  const { data: milestones } = await supabase
    .from("referral_milestones")
    .select("id, required_referrals, reward_discount_percent")
    .lte("required_referrals", totalReferrals)
    .order("required_referrals", { ascending: true });

  if (!milestones || milestones.length === 0) {
    console.log("[referral-commission][client] No milestones reached");
    return { success: true, milestones_awarded: 0 };
  }

  let milestonesAwarded = 0;

  for (const milestone of milestones) {
    // 4. Check if already rewarded (using user_milestone_rewards)
    const { count: rewardCount } = await supabase
      .from("user_milestone_rewards")
      .select("id", { count: "exact", head: true })
      .eq("user_id", referrerId)
      .eq("milestone_id", milestone.id);

    if (rewardCount && rewardCount > 0) {
      continue; // Already rewarded
    }

    // 5. Generate milestone coupon
    const firstName = updatedReferrer?.first_name || "USER";
    const prefix = firstName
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
      console.error("[referral-commission][client] Failed to create milestone coupon:", couponErr);
      continue;
    }

    // 6. Record in user_milestone_rewards
    const { error: rewardInsertErr } = await supabase
      .from("user_milestone_rewards")
      .insert({
        user_id: referrerId,
        milestone_id: milestone.id,
        coupon_id: coupon.id,
      });

    if (rewardInsertErr) {
      // UNIQUE constraint — already awarded (race condition)
      if (rewardInsertErr.code === "23505") {
        console.log(`[referral-commission][client] Milestone ${milestone.required_referrals} already awarded (race)`);
        continue;
      }
      console.error("[referral-commission][client] Failed to record milestone reward:", rewardInsertErr);
      continue;
    }

    milestonesAwarded++;
    console.log(`[referral-commission][client] Milestone ${milestone.required_referrals} reached! Coupon: ${couponCode}`);

    // 7. Send milestone email
    try {
      const { data: { user: referrerAuth } } = await supabase.auth.admin.getUserById(referrerId);
      if (referrerAuth?.email) {
        const appUrl = Deno.env.get("APP_URL") || "https://www.modifybr.com.br";
        const nome = escapeHtml(firstName.split(" ")[0]);
        const pct = milestone.reward_discount_percent;

        const html = `<!DOCTYPE html><html lang="pt-BR"><head><meta charset="utf-8"><title>Cupom Ganho</title></head><body style="margin:0;padding:0;background:#f7f7f7;font-family:'Segoe UI',Roboto,Helvetica,Arial,sans-serif;"><table width="100%" cellpadding="0" cellspacing="0" style="background:#f7f7f7;padding:32px 0;"><tr><td align="center"><table width="600" cellpadding="0" cellspacing="0" style="background:#fff;border-radius:12px;overflow:hidden;box-shadow:0 2px 8px rgba(0,0,0,0.06);"><tr><td style="background:#e6a57e;padding:28px 32px;text-align:center;"><h1 style="margin:0;color:#fff;font-size:24px;">Modify</h1></td></tr><tr><td style="padding:32px;"><h2 style="color:#333;">Parabéns, ${nome}! 🎉</h2><p style="font-size:16px;color:#333;">Você atingiu <strong>${milestone.required_referrals} indicação${milestone.required_referrals > 1 ? "ões" : ""}</strong> e ganhou um cupom exclusivo!</p><div style="background:#f0fdf4;border:2px solid #22c55e;border-radius:12px;padding:24px;text-align:center;margin:24px 0;"><p style="margin:0 0 8px;font-size:14px;color:#666;">Seu cupom de <strong>${pct}% de desconto</strong>:</p><p style="margin:0;font-size:28px;font-weight:700;color:#22c55e;letter-spacing:2px;">${escapeHtml(couponCode)}</p><p style="margin:8px 0 0;font-size:13px;color:#999;">Válido por 90 dias · Uso único</p></div><div style="text-align:center;margin:24px 0;"><a href="${appUrl}" style="display:inline-block;background:#e6a57e;color:#fff;text-decoration:none;padding:14px 32px;border-radius:8px;font-size:16px;font-weight:600;">Usar meu cupom</a></div><p style="font-size:14px;color:#666;">Continue indicando e ganhe ainda mais cupons!</p></td></tr><tr><td style="padding:20px 32px;background:#fafafa;border-top:1px solid #eee;text-align:center;"><p style="margin:0;font-size:12px;color:#aaa;">Modify — Moda independente brasileira</p></td></tr></table></td></tr></table></body></html>`;
        const text = `Parabéns, ${firstName.split(" ")[0]}! Você atingiu ${milestone.required_referrals} indicação${milestone.required_referrals > 1 ? "ões" : ""} e ganhou um cupom de ${pct}% de desconto: ${couponCode}. Válido por 90 dias, uso único. Use em ${appUrl}`;

        await supabase.functions.invoke("send-email", {
          body: {
            to: referrerAuth.email,
            subject: `Parabéns! Você ganhou um cupom de ${pct}% de desconto! 🎉`,
            html,
            text,
          },
        });

        console.log(`[referral-commission][client] Milestone email sent to ${referrerAuth.email}`);
      }
    } catch (emailErr) {
      console.error("[referral-commission][client] Milestone email error:", emailErr);
    }
  }

  return { success: true, milestones_awarded: milestonesAwarded };
}

// ─── MAIN HANDLER ───────────────────────────────────────────────────────────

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
      .select("id, user_id, subtotal, discount_amount, order_number")
      .eq("id", orderId)
      .single();

    if (orderErr || !order) {
      console.error("[referral-commission] Order not found:", orderErr);
      return jsonResponse({ error: "Order not found" }, 404);
    }

    // 2. Check if buyer has a referral binding (referred_by now points to users.id)
    const { data: buyer } = await supabase
      .from("users")
      .select("referred_by")
      .eq("id", order.user_id)
      .single();

    if (!buyer?.referred_by) {
      console.log("[referral-commission] Buyer has no referred_by — skipping");
      return jsonResponse({ success: true, skipped: true }, 200);
    }

    // 3. Check if this is the buyer's first PAID order
    const { count: paidOrderCount } = await supabase
      .from("orders")
      .select("id", { count: "exact", head: true })
      .eq("user_id", order.user_id)
      .eq("payment_status", "PAID");

    if (paidOrderCount && paidOrderCount > 1) {
      console.log("[referral-commission] Not first purchase — skipping");
      return jsonResponse({ success: true, skipped: true, reason: "not_first_purchase" }, 200);
    }

    // 4. Block self-referral
    if (buyer.referred_by === order.user_id) {
      console.log("[referral-commission] Self-purchase blocked");
      return jsonResponse({ success: true, skipped: true, reason: "self_purchase" }, 200);
    }

    // 5. Determine referrer type: check if referrer is an approved affiliate
    //    referred_by now stores users.id, so look up affiliate_profiles via user_id
    const { data: affiliate } = await supabase
      .from("affiliate_profiles")
      .select("id, user_id, type, status, tier_id, custom_commission_rate, total_sales_count, total_sales_amount, pending_balance")
      .eq("user_id", buyer.referred_by)
      .eq("status", "approved")
      .single();

    // ─── CLIENT REFERRAL PATH ─────────────────────────────────────────────
    if (!affiliate) {
      console.log("[referral-commission] Referrer is not an approved affiliate — client referral path");

      const result = await handleClientReferral(supabase, buyer.referred_by, orderId);

      console.log(`[referral-commission] Client referral done. Milestones awarded: ${result.milestones_awarded}`);
      return jsonResponse({
        success: true,
        path: "client_referral",
        referrer_id: buyer.referred_by,
        milestones_awarded: result.milestones_awarded,
      }, 200);
    }

    // ─── AFFILIATE PATH ──────────────────────────────────────────────────

    console.log(`[referral-commission] Referrer is approved affiliate ${affiliate.id} — affiliate path`);

    // 6. Idempotency check
    const { count: existingCount } = await supabase
      .from("affiliate_commissions")
      .select("id", { count: "exact", head: true })
      .eq("order_id", orderId);

    if (existingCount && existingCount > 0) {
      console.log("[referral-commission] Commission already exists for order:", orderId);
      return jsonResponse({ success: true, skipped: true, reason: "already_exists" }, 200);
    }

    // 7. Determine commission rate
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

    // 8. Calculate commission
    const orderAmount = Number(order.subtotal) - Number(order.discount_amount || 0);
    if (orderAmount <= 0) {
      console.log("[referral-commission] Order amount is zero or negative — skipping");
      return jsonResponse({ success: true, skipped: true, reason: "zero_amount" }, 200);
    }
    const commissionAmount = Math.round(orderAmount * (commissionPercent / 100) * 100) / 100;
    const quarantineUntil = new Date(Date.now() + 14 * 24 * 60 * 60 * 1000).toISOString();

    console.log(`[referral-commission] Rate: ${commissionPercent}%, Amount: ${commissionAmount}, Base: ${orderAmount}`);

    // 9. Insert commission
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
      if (insertErr.code === "23505") {
        console.log("[referral-commission] Duplicate insert (concurrent call) — skipping");
        return jsonResponse({ success: true, skipped: true, reason: "duplicate" }, 200);
      }
      console.error("[referral-commission] Insert error:", insertErr);
      return jsonResponse({ error: "Failed to insert commission" }, 500);
    }

    // 10. Update affiliate profile balances (atomic RPC)
    await supabase.rpc("add_affiliate_commission_stats", {
      p_affiliate_id: affiliate.id,
      p_order_amount: orderAmount,
      p_commission_amount: commissionAmount,
    });

    // 11. Update referral_tracking
    const { data: affProfile } = await supabase
      .from("affiliate_profiles")
      .select("referral_code")
      .eq("id", affiliate.id)
      .single();

    if (affProfile?.referral_code) {
      const { data: trackingRows } = await supabase
        .from("referral_tracking")
        .select("id")
        .eq("referral_code", affProfile.referral_code)
        .is("converted_order_id", null)
        .order("landed_at", { ascending: false })
        .limit(1);

      if (trackingRows && trackingRows.length > 0) {
        await supabase
          .from("referral_tracking")
          .update({ converted_order_id: orderId })
          .eq("id", trackingRows[0].id);
      }
    }

    // 12. Check tier promotion (only for affiliates without custom rate)
    if (affiliate.type === "affiliate" && affiliate.custom_commission_rate === null) {
      const { data: updatedProfile } = await supabase
        .from("affiliate_profiles")
        .select("total_sales_count")
        .eq("id", affiliate.id)
        .single();

      const newSalesCount = updatedProfile?.total_sales_count ?? (affiliate.total_sales_count || 0) + 1;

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

    // Milestones removed from affiliate path in v3 — handled by handleClientReferral() for non-affiliate referrers

    // 13. Send sale attributed email to affiliate
    try {
      const { data: { user: affiliateUser } } = await supabase.auth.admin.getUserById(affiliate.user_id);
      if (affiliateUser?.email) {
        const { data: userData } = await supabase
          .from("users")
          .select("first_name")
          .eq("id", affiliate.user_id)
          .maybeSingle();

        const { data: updatedBalances } = await supabase
          .from("affiliate_profiles")
          .select("pending_balance")
          .eq("id", affiliate.id)
          .single();
        const newPendingBalance = Number(updatedBalances?.pending_balance || 0);

        const appUrl = Deno.env.get("APP_URL") || "https://www.modifybr.com.br";
        const nome = escapeHtml(userData?.first_name?.split(" ")[0] || "Afiliado");
        const displayOrder = escapeHtml(order.order_number || orderId.substring(0, 8));
        const releaseDate = new Date(quarantineUntil).toLocaleDateString("pt-BR", { timeZone: "America/Sao_Paulo" });

        const saleYear = new Date().getFullYear();
        const salePreheaderPad = Array(100).fill('&#847;&zwnj;&nbsp;').join('');
        const html = `<!DOCTYPE html>
<html lang="pt-BR" xmlns:v="urn:schemas-microsoft-com:vml" xmlns:o="urn:schemas-microsoft-com:office:office">
<head>
  <meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1.0"><meta name="color-scheme" content="light only">
  <title>Venda Atribuída — Modify</title>
  <!--[if mso]><style>*{font-family:Arial,sans-serif!important}</style><![endif]-->
</head>
<body bgcolor="#f5f5f5" style="margin:0;padding:0;color-scheme:light only;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Arial,sans-serif;">
  <div style="display:none;font-size:1px;line-height:1px;max-height:0px;max-width:0px;opacity:0;overflow:hidden;mso-hide:all;">Comissão de ${escapeHtml(formatBRL(commissionAmount))} registrada</div>
  <div style="display:none;max-height:0;overflow:hidden;mso-hide:all;">${salePreheaderPad}</div>
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" bgcolor="#f5f5f5">
    <tr><td align="center" style="padding:24px 8px;">
      <table role="presentation" width="600" cellpadding="0" cellspacing="0" border="0" style="max-width:600px;width:100%;background:#ffffff;border-radius:12px;overflow:hidden;">
        <tr><td style="height:3px;background:linear-gradient(90deg,#e6a57e,#d4956e);font-size:0;line-height:0;" height="3">&nbsp;</td></tr>
        <tr><td style="padding:16px 24px;border-bottom:1px solid #f0f0f0;">
          <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0"><tr>
            <td width="32" style="width:32px;"><div style="width:32px;height:32px;background:#e6a57e;border-radius:8px;text-align:center;line-height:32px;font-size:14px;font-weight:700;color:#ffffff;">M</div></td>
            <td width="10" style="width:10px;"></td>
            <td style="font-size:14px;font-weight:700;letter-spacing:1.5px;color:#1a1a1a;">MODIFY</td>
            <td align="right"><span style="font-size:9px;color:#737373;background:#f5f5f5;padding:3px 8px;border-radius:4px;">Indicações</span></td>
          </tr></table>
        </td></tr>
        <tr><td style="padding:28px 24px;">
          <p style="font-size:20px;font-weight:700;color:#1a1a1a;margin:0 0 6px;">Nova venda atribuída!</p>
          <p style="font-size:13px;color:#666;margin:0 0 20px;">Olá, ${nome}! Um indicado seu fez a primeira compra e uma comissão foi registrada.</p>
          <div style="margin:20px 0;">
            <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">
              <tr>
                <td width="50%" style="width:50%;padding:3px 3px 3px 0;" valign="top">
                  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0"><tr><td bgcolor="#f9f9f9" style="border-radius:8px;padding:12px;">
                    <div style="font-size:9px;color:#737373;text-transform:uppercase;letter-spacing:1px;">Pedido</div>
                    <div style="font-size:12px;font-weight:600;color:#1a1a1a;margin-top:4px;">#${displayOrder}</div>
                  </td></tr></table>
                </td>
                <td width="50%" style="width:50%;padding:3px 0 3px 3px;" valign="top">
                  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0"><tr><td bgcolor="#f9f9f9" style="border-radius:8px;padding:12px;">
                    <div style="font-size:9px;color:#737373;text-transform:uppercase;letter-spacing:1px;">Valor base</div>
                    <div style="font-size:12px;font-weight:600;color:#1a1a1a;margin-top:4px;">${escapeHtml(formatBRL(orderAmount))}</div>
                  </td></tr></table>
                </td>
              </tr>
            </table>
            <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin-top:2px;">
              <tr>
                <td width="100%" style="width:100%;padding:3px 0;" valign="top">
                  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0"><tr><td bgcolor="#f0fdf4" style="border-radius:8px;padding:16px;text-align:center;">
                    <div style="font-size:9px;color:#737373;text-transform:uppercase;letter-spacing:1px;">Comissão (${commissionPercent}%)</div>
                    <div style="font-size:20px;font-weight:700;color:#1a1a1a;margin-top:4px;">${escapeHtml(formatBRL(commissionAmount))}</div>
                  </td></tr></table>
                </td>
              </tr>
            </table>
            <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin-top:2px;">
              <tr>
                <td width="50%" style="width:50%;padding:3px 3px 3px 0;" valign="top">
                  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0"><tr><td bgcolor="#f9f9f9" style="border-radius:8px;padding:12px;">
                    <div style="font-size:9px;color:#737373;text-transform:uppercase;letter-spacing:1px;">Liberação</div>
                    <div style="font-size:12px;font-weight:600;color:#1a1a1a;margin-top:4px;">${escapeHtml(releaseDate)}</div>
                  </td></tr></table>
                </td>
                <td width="50%" style="width:50%;padding:3px 0 3px 3px;" valign="top">
                  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0"><tr><td bgcolor="#f9f9f9" style="border-radius:8px;padding:12px;">
                    <div style="font-size:9px;color:#737373;text-transform:uppercase;letter-spacing:1px;">Saldo pendente</div>
                    <div style="font-size:12px;font-weight:600;color:#1a1a1a;margin-top:4px;">${escapeHtml(formatBRL(newPendingBalance))}</div>
                  </td></tr></table>
                </td>
              </tr>
            </table>
          </div>
          <div style="text-align:center;margin:24px 0;">
            <table role="presentation" cellpadding="0" cellspacing="0" border="0" style="margin:0 auto;"><tr>
              <td align="center" bgcolor="#1a1a1a" style="border-radius:8px;padding:12px 32px;text-align:center;mso-padding-alt:12px 32px;">
                <a href="${appUrl}/conta/afiliado" style="color:#ffffff;font-size:13px;font-weight:600;text-decoration:none;display:inline-block;text-align:center;line-height:100%;">Ver meu painel</a>
              </td>
            </tr></table>
          </div>
          <p style="font-size:12px;color:#a3a3a3;line-height:1.6;margin:0;">A comissão ficará pendente por 14 dias. Após esse período, será liberada para saque.</p>
          <div style="border-top:1px solid #f0f0f0;padding-top:16px;margin-top:24px;"><p style="font-size:13px;color:#a3a3a3;margin:0;">Equipe Modify</p></div>
        </td></tr>
        <tr><td style="padding:16px 24px;background:#fafafa;border-top:1px solid #f0f0f0;border-radius:0 0 12px 12px;text-align:center;">
          <a href="${appUrl}/minha-conta/pedidos" style="color:#737373;font-size:11px;text-decoration:none;">Minha conta</a>
          <span style="color:#d4d4d4;margin:0 6px;font-size:11px;">·</span>
          <a href="${appUrl}/minha-conta/suporte" style="color:#737373;font-size:11px;text-decoration:none;">Suporte</a>
          <span style="color:#d4d4d4;margin:0 6px;font-size:11px;">·</span>
          <a href="${appUrl}" style="color:#737373;font-size:11px;text-decoration:none;">modifybr.com.br</a>
          <p style="font-size:10px;color:#a3a3a3;margin-top:8px;margin-bottom:0;">Este é um email automático — não responda diretamente.</p>
          <p style="font-size:10px;color:#a3a3a3;margin-top:4px;margin-bottom:0;">© ${saleYear} Modify</p>
        </td></tr>
      </table>
    </td></tr>
  </table>
</body>
</html>`;
        const text = `Olá, ${userData?.first_name?.split(" ")[0] || "Afiliado"}! Nova venda atribuída! Pedido #${order.order_number || orderId.substring(0, 8)}, comissão de ${formatBRL(commissionAmount)} (${commissionPercent}%). Liberação em ${releaseDate}. Saldo pendente: ${formatBRL(newPendingBalance)}. Acesse: ${appUrl}/conta/afiliado\n\n---\nModify — modifybr.com.br`;

        await supabase.functions.invoke("send-email", {
          body: {
            to: affiliateUser.email,
            subject: `Nova venda atribuída — comissão de ${formatBRL(commissionAmount)}`,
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
      path: "affiliate",
      commission_amount: commissionAmount,
      commission_percent: commissionPercent,
      affiliate_id: affiliate.id,
    }, 200);

  } catch (error) {
    console.error("[referral-commission] Unexpected error:", error);
    return jsonResponse({ error: error instanceof Error ? error.message : "Internal error" }, 500);
  }
});
