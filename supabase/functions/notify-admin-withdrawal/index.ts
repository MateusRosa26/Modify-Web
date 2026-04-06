/**
 * Edge Function: notify-admin-withdrawal
 * Sends an email to all ADMIN users when an affiliate requests a withdrawal.
 * Called by the frontend after a successful withdrawal request.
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
    const { withdrawalId } = await req.json();
    if (!withdrawalId) return jsonResponse({ error: "withdrawalId required" }, 400);

    // 1. Fetch withdrawal details
    const { data: withdrawal, error: wErr } = await supabase
      .from("affiliate_withdrawals")
      .select("id, affiliate_id, amount, pix_key, status, requested_at")
      .eq("id", withdrawalId)
      .single();

    if (wErr || !withdrawal) {
      console.error("[notify-admin-withdrawal] Withdrawal not found:", wErr);
      return jsonResponse({ error: "Withdrawal not found" }, 404);
    }

    // 2. Fetch affiliate profile
    const { data: affiliate } = await supabase
      .from("affiliate_profiles")
      .select("id, user_id, referral_code, balance, pending_balance")
      .eq("id", withdrawal.affiliate_id)
      .single();

    if (!affiliate) {
      return jsonResponse({ error: "Affiliate not found" }, 404);
    }

    // 3. Fetch affiliate user name
    const { data: userData } = await supabase
      .from("users")
      .select("first_name, last_name, email")
      .eq("id", affiliate.user_id)
      .maybeSingle();

    const affiliateName = escapeHtml(
      [userData?.first_name, userData?.last_name].filter(Boolean).join(" ") || "Afiliado",
    );
    const affiliateEmail = escapeHtml(userData?.email || "—");

    // 4. Get all admin users
    const { data: admins } = await supabase
      .from("users")
      .select("id, email")
      .eq("user_type", "ADMIN");

    if (!admins || admins.length === 0) {
      console.warn("[notify-admin-withdrawal] No admin users found");
      return jsonResponse({ success: true, sent: 0 }, 200);
    }

    // 5. Get admin emails from auth
    const adminEmails: string[] = [];
    for (const admin of admins) {
      const { data: { user: authUser } } = await supabase.auth.admin.getUserById(admin.id);
      if (authUser?.email) adminEmails.push(authUser.email);
    }

    if (adminEmails.length === 0) {
      console.warn("[notify-admin-withdrawal] No admin emails found");
      return jsonResponse({ success: true, sent: 0 }, 200);
    }

    // 6. Build email
    const amount = Number(withdrawal.amount);
    const pixKey = escapeHtml(withdrawal.pix_key);
    const requestDate = new Date(withdrawal.requested_at).toLocaleDateString("pt-BR", {
      timeZone: "America/Sao_Paulo",
      day: "2-digit",
      month: "2-digit",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });
    const appUrl = Deno.env.get("APP_URL") || "https://www.modifybr.com.br";
    const remainingBalance = Number(affiliate.balance);

    const html = `<!DOCTYPE html><html lang="pt-BR"><head><meta charset="utf-8"><title>Solicitação de Saque</title></head><body style="margin:0;padding:0;background:#f7f7f7;font-family:'Segoe UI',Roboto,Helvetica,Arial,sans-serif;"><table width="100%" cellpadding="0" cellspacing="0" style="background:#f7f7f7;padding:32px 0;"><tr><td align="center"><table width="600" cellpadding="0" cellspacing="0" style="background:#fff;border-radius:12px;overflow:hidden;box-shadow:0 2px 8px rgba(0,0,0,0.06);"><tr><td style="background:#e6a57e;padding:28px 32px;text-align:center;"><h1 style="margin:0;color:#fff;font-size:24px;">Modify</h1></td></tr><tr><td style="padding:32px;"><h2 style="color:#333;">Nova solicitação de saque 💸</h2><p style="font-size:16px;color:#333;">Um afiliado solicitou um saque via PIX. Ação necessária.</p><div style="background:#fef3c7;border:2px solid #f59e0b;border-radius:12px;padding:24px;text-align:center;margin:24px 0;"><p style="margin:0 0 8px;font-size:14px;color:#92400e;">Valor solicitado</p><p style="margin:0;font-size:32px;font-weight:700;color:#92400e;">${escapeHtml(formatBRL(amount))}</p></div><div style="background:#f5f5f5;border-radius:8px;padding:20px;margin:24px 0;"><table width="100%" cellpadding="8" cellspacing="0"><tr><td style="color:#666;border-bottom:1px solid #eee;">Afiliado</td><td style="text-align:right;font-weight:600;border-bottom:1px solid #eee;">${affiliateName}</td></tr><tr><td style="color:#666;border-bottom:1px solid #eee;">Email</td><td style="text-align:right;font-weight:600;border-bottom:1px solid #eee;">${affiliateEmail}</td></tr><tr><td style="color:#666;border-bottom:1px solid #eee;">Código</td><td style="text-align:right;font-weight:600;border-bottom:1px solid #eee;">${escapeHtml(affiliate.referral_code || "—")}</td></tr><tr><td style="color:#666;border-bottom:1px solid #eee;">Chave PIX</td><td style="text-align:right;font-weight:600;border-bottom:1px solid #eee;">${pixKey}</td></tr><tr><td style="color:#666;border-bottom:1px solid #eee;">Data</td><td style="text-align:right;font-weight:600;border-bottom:1px solid #eee;">${escapeHtml(requestDate)}</td></tr><tr><td style="color:#666;">Saldo restante</td><td style="text-align:right;font-weight:600;">${escapeHtml(formatBRL(remainingBalance))}</td></tr></table></div><div style="text-align:center;margin:24px 0;"><a href="${appUrl}/admin/saques" style="display:inline-block;background:#e6a57e;color:#fff;text-decoration:none;padding:14px 32px;border-radius:8px;font-size:16px;font-weight:600;">Processar saque</a></div><p style="font-size:13px;color:#999;">Acesse o painel admin para aprovar/rejeitar e efetuar o PIX.</p></td></tr><tr><td style="padding:20px 32px;background:#fafafa;border-top:1px solid #eee;text-align:center;"><p style="margin:0;font-size:12px;color:#aaa;">Modify — Moda independente brasileira</p></td></tr></table></td></tr></table></body></html>`;

    const text = `Nova solicitação de saque!\n\nAfiliado: ${userData?.first_name || "Afiliado"} (${userData?.email || "—"})\nCódigo: ${affiliate.referral_code || "—"}\nValor: ${formatBRL(amount)}\nChave PIX: ${withdrawal.pix_key}\nData: ${requestDate}\nSaldo restante: ${formatBRL(remainingBalance)}\n\nAcesse ${appUrl}/admin/saques para processar.`;

    // 7. Send email to all admins
    let sent = 0;
    for (const email of adminEmails) {
      try {
        await supabase.functions.invoke("send-email", {
          body: {
            to: email,
            subject: `Solicitação de saque: ${formatBRL(amount)} — ${userData?.first_name || "Afiliado"}`,
            html,
            text,
          },
        });
        sent++;
        console.log(`[notify-admin-withdrawal] Email sent to: ${email}`);
      } catch (emailErr) {
        console.error(`[notify-admin-withdrawal] Failed to send to ${email}:`, emailErr);
      }
    }

    console.log(`[notify-admin-withdrawal] Done. Sent to ${sent}/${adminEmails.length} admins`);
    return jsonResponse({ success: true, sent }, 200);

  } catch (error) {
    console.error("[notify-admin-withdrawal] Unexpected error:", error);
    return jsonResponse({ error: error instanceof Error ? error.message : "Internal error" }, 500);
  }
});
