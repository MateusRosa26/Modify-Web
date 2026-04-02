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
