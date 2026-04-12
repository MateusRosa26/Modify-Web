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

        // Debit pending_balance (atomic RPC)
        await supabase.rpc("cancel_affiliate_commission", {
          p_affiliate_id: commission.affiliate_id,
          p_amount: amount,
        });

        cancelled++;
        console.log(`[referral-cron] Cancelled commission ${commission.id} (order ${order.status}/${order.payment_status})`);
      } else {
        // Release commission: pending → available, move pending_balance → balance
        await supabase
          .from("affiliate_commissions")
          .update({ status: "available" })
          .eq("id", commission.id);

        // Atomic balance update via RPC
        await supabase.rpc("release_affiliate_commission", {
          p_affiliate_id: commission.affiliate_id,
          p_amount: amount,
        });

        // Fetch profile for email (read-only, no race concern)
        const { data: profile } = await supabase
          .from("affiliate_profiles")
          .select("balance, user_id")
          .eq("id", commission.affiliate_id)
          .single();

        if (profile) {
          const newBalance = Number(profile.balance);

          // Send release email
          try {
            const { data: { user: affiliateUser } } = await supabase.auth.admin.getUserById(profile.user_id);
            if (affiliateUser?.email) {
              const { data: userData } = await supabase
                .from("users")
                .select("first_name")
                .eq("id", profile.user_id)
                .maybeSingle();

              const appUrl = Deno.env.get("APP_URL") || "https://www.modifybr.com.br";
              const nome = escapeHtml(userData?.first_name?.split(" ")[0] || "Afiliado");

              const cronYear = new Date().getFullYear();
              const cronPreheaderPad = Array(100).fill('&#847;&zwnj;&nbsp;').join('');
              const html = `<!DOCTYPE html>
<html lang="pt-BR" xmlns:v="urn:schemas-microsoft-com:vml" xmlns:o="urn:schemas-microsoft-com:office:office">
<head>
  <meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1.0"><meta name="color-scheme" content="light only">
  <title>Comissão Liberada — Modify</title>
  <!--[if mso]><style>*{font-family:Arial,sans-serif!important}</style><![endif]-->
</head>
<body bgcolor="#f5f5f5" style="margin:0;padding:0;color-scheme:light only;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Arial,sans-serif;">
  <div style="display:none;font-size:1px;line-height:1px;max-height:0px;max-width:0px;opacity:0;overflow:hidden;mso-hide:all;">Comissão de ${escapeHtml(formatBRL(amount))} disponível para saque</div>
  <div style="display:none;max-height:0;overflow:hidden;mso-hide:all;">${cronPreheaderPad}</div>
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
          <p style="font-size:20px;font-weight:700;color:#1a1a1a;margin:0 0 6px;">Comissão liberada!</p>
          <p style="font-size:13px;color:#666;margin:0 0 20px;">Olá, ${nome}! Uma comissão foi liberada e está disponível para saque.</p>
          <div style="margin:20px 0;">
            <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">
              <tr>
                <td width="50%" style="width:50%;padding:3px 3px 3px 0;" valign="top">
                  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0"><tr><td bgcolor="#f0fdf4" style="border-radius:8px;padding:16px;text-align:center;">
                    <div style="font-size:9px;color:#737373;text-transform:uppercase;letter-spacing:1px;">Valor liberado</div>
                    <div style="font-size:20px;font-weight:700;color:#1a1a1a;margin-top:4px;">${escapeHtml(formatBRL(amount))}</div>
                  </td></tr></table>
                </td>
                <td width="50%" style="width:50%;padding:3px 0 3px 3px;" valign="top">
                  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0"><tr><td bgcolor="#f9f9f9" style="border-radius:8px;padding:16px;text-align:center;">
                    <div style="font-size:9px;color:#737373;text-transform:uppercase;letter-spacing:1px;">Saldo para saque</div>
                    <div style="font-size:20px;font-weight:700;color:#1a1a1a;margin-top:4px;">${escapeHtml(formatBRL(newBalance))}</div>
                  </td></tr></table>
                </td>
              </tr>
            </table>
          </div>
          <div style="text-align:center;margin:24px 0;">
            <table role="presentation" cellpadding="0" cellspacing="0" border="0" style="margin:0 auto;"><tr>
              <td align="center" bgcolor="#1a1a1a" style="border-radius:8px;padding:12px 32px;text-align:center;mso-padding-alt:12px 32px;">
                <a href="${appUrl}/conta/afiliado/saques" style="color:#ffffff;font-size:13px;font-weight:600;text-decoration:none;display:inline-block;text-align:center;line-height:100%;">Solicitar saque</a>
              </td>
            </tr></table>
          </div>
          <div style="border-top:1px solid #f0f0f0;padding-top:16px;margin-top:24px;"><p style="font-size:13px;color:#a3a3a3;margin:0;">Equipe Modify</p></div>
        </td></tr>
        <tr><td style="padding:16px 24px;background:#fafafa;border-top:1px solid #f0f0f0;border-radius:0 0 12px 12px;text-align:center;">
          <a href="${appUrl}/minha-conta/pedidos" style="color:#737373;font-size:11px;text-decoration:none;">Minha conta</a>
          <span style="color:#d4d4d4;margin:0 6px;font-size:11px;">·</span>
          <a href="${appUrl}/minha-conta/suporte" style="color:#737373;font-size:11px;text-decoration:none;">Suporte</a>
          <span style="color:#d4d4d4;margin:0 6px;font-size:11px;">·</span>
          <a href="${appUrl}" style="color:#737373;font-size:11px;text-decoration:none;">modifybr.com.br</a>
          <p style="font-size:10px;color:#a3a3a3;margin-top:8px;margin-bottom:0;">Este é um email automático — não responda diretamente.</p>
          <p style="font-size:10px;color:#a3a3a3;margin-top:4px;margin-bottom:0;">© ${cronYear} Modify</p>
        </td></tr>
      </table>
    </td></tr>
  </table>
</body>
</html>`;
              const text = `Olá, ${userData?.first_name?.split(" ")[0] || "Afiliado"}! Comissão de ${formatBRL(amount)} liberada! Saldo disponível: ${formatBRL(newBalance)}. Solicite seu saque em ${appUrl}/conta/afiliado/saques\n\n---\nModify — modifybr.com.br`;

              await supabase.functions.invoke("send-email", {
                body: {
                  to: affiliateUser.email,
                  subject: `Comissão de ${formatBRL(amount)} liberada para saque`,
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
