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

    const year = new Date().getFullYear();
    const preheaderPadding = Array(100).fill('&#847;&zwnj;&nbsp;').join('');

    const html = `<!DOCTYPE html>
<html lang="pt-BR" xmlns:v="urn:schemas-microsoft-com:vml" xmlns:o="urn:schemas-microsoft-com:office:office">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <meta name="color-scheme" content="light only">
  <title>Solicitação de Saque — Modify</title>
  <!--[if mso]><style>*{font-family:Arial,sans-serif!important}</style><![endif]-->
</head>
<body bgcolor="#f5f5f5" style="margin:0;padding:0;color-scheme:light only;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Arial,sans-serif;">
  <div style="display:none;font-size:1px;line-height:1px;max-height:0px;max-width:0px;opacity:0;overflow:hidden;mso-hide:all;">Saque de ${escapeHtml(formatBRL(amount))} solicitado por ${affiliateName}</div>
  <div style="display:none;max-height:0;overflow:hidden;mso-hide:all;">${preheaderPadding}</div>
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" bgcolor="#f5f5f5">
    <tr><td align="center" style="padding:24px 8px;">
      <table role="presentation" width="600" cellpadding="0" cellspacing="0" border="0" style="max-width:600px;width:100%;background:#ffffff;border-radius:12px;overflow:hidden;">
        <tr><td style="height:3px;background:linear-gradient(90deg,#e6a57e,#d4956e);font-size:0;line-height:0;" height="3">&nbsp;</td></tr>
        <tr><td style="padding:16px 24px;border-bottom:1px solid #f0f0f0;">
          <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">
            <tr>
              <td width="32" style="width:32px;"><div style="width:32px;height:32px;background:#e6a57e;border-radius:8px;text-align:center;line-height:32px;font-size:14px;font-weight:700;color:#ffffff;">M</div></td>
              <td width="10" style="width:10px;"></td>
              <td style="font-size:14px;font-weight:700;letter-spacing:1.5px;color:#1a1a1a;">MODIFY</td>
              <td align="right"><span style="font-size:9px;color:#737373;background:#f5f5f5;padding:3px 8px;border-radius:4px;">Admin</span></td>
            </tr>
          </table>
        </td></tr>
        <tr><td style="padding:28px 24px;">
          <p style="font-size:20px;font-weight:700;color:#1a1a1a;margin:0 0 6px;">Nova solicitação de saque</p>
          <p style="font-size:13px;color:#666;margin:0 0 20px;">Um afiliado solicitou um saque via PIX. Ação necessária.</p>
          <div style="margin:20px 0;">
            <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">
              <tr>
                <td width="100%" style="width:100%;padding:3px 0;" valign="top">
                  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">
                    <tr><td bgcolor="#fef3c7" style="border-radius:8px;padding:16px;text-align:center;">
                      <div style="font-size:9px;color:#92400e;text-transform:uppercase;letter-spacing:1px;">Valor solicitado</div>
                      <div style="font-size:24px;font-weight:700;color:#92400e;margin-top:4px;">${escapeHtml(formatBRL(amount))}</div>
                    </td></tr>
                  </table>
                </td>
              </tr>
            </table>
          </div>
          <div style="margin:20px 0;">
            <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">
              <tr>
                <td width="50%" style="width:50%;padding:3px 3px 3px 0;" valign="top">
                  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0"><tr><td bgcolor="#f9f9f9" style="border-radius:8px;padding:12px;">
                    <div style="font-size:9px;color:#737373;text-transform:uppercase;letter-spacing:1px;">Afiliado</div>
                    <div style="font-size:12px;font-weight:600;color:#1a1a1a;margin-top:4px;">${affiliateName}</div>
                  </td></tr></table>
                </td>
                <td width="50%" style="width:50%;padding:3px 0 3px 3px;" valign="top">
                  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0"><tr><td bgcolor="#f9f9f9" style="border-radius:8px;padding:12px;">
                    <div style="font-size:9px;color:#737373;text-transform:uppercase;letter-spacing:1px;">Email</div>
                    <div style="font-size:12px;font-weight:600;color:#1a1a1a;margin-top:4px;">${affiliateEmail}</div>
                  </td></tr></table>
                </td>
              </tr>
            </table>
            <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin-top:2px;">
              <tr>
                <td width="50%" style="width:50%;padding:3px 3px 3px 0;" valign="top">
                  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0"><tr><td bgcolor="#f9f9f9" style="border-radius:8px;padding:12px;">
                    <div style="font-size:9px;color:#737373;text-transform:uppercase;letter-spacing:1px;">Código</div>
                    <div style="font-size:12px;font-weight:600;color:#1a1a1a;margin-top:4px;">${escapeHtml(affiliate.referral_code || "—")}</div>
                  </td></tr></table>
                </td>
                <td width="50%" style="width:50%;padding:3px 0 3px 3px;" valign="top">
                  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0"><tr><td bgcolor="#f9f9f9" style="border-radius:8px;padding:12px;">
                    <div style="font-size:9px;color:#737373;text-transform:uppercase;letter-spacing:1px;">Chave PIX</div>
                    <div style="font-size:12px;font-weight:600;color:#1a1a1a;margin-top:4px;">${pixKey}</div>
                  </td></tr></table>
                </td>
              </tr>
            </table>
            <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin-top:2px;">
              <tr>
                <td width="50%" style="width:50%;padding:3px 3px 3px 0;" valign="top">
                  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0"><tr><td bgcolor="#f9f9f9" style="border-radius:8px;padding:12px;">
                    <div style="font-size:9px;color:#737373;text-transform:uppercase;letter-spacing:1px;">Data</div>
                    <div style="font-size:12px;font-weight:600;color:#1a1a1a;margin-top:4px;">${escapeHtml(requestDate)}</div>
                  </td></tr></table>
                </td>
                <td width="50%" style="width:50%;padding:3px 0 3px 3px;" valign="top">
                  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0"><tr><td bgcolor="#f9f9f9" style="border-radius:8px;padding:12px;">
                    <div style="font-size:9px;color:#737373;text-transform:uppercase;letter-spacing:1px;">Saldo restante</div>
                    <div style="font-size:12px;font-weight:600;color:#1a1a1a;margin-top:4px;">${escapeHtml(formatBRL(remainingBalance))}</div>
                  </td></tr></table>
                </td>
              </tr>
            </table>
          </div>
          <div style="text-align:center;margin:24px 0;">
            <table role="presentation" cellpadding="0" cellspacing="0" border="0" style="margin:0 auto;">
              <tr>
                <td align="center" bgcolor="#1a1a1a" style="border-radius:8px;padding:12px 32px;text-align:center;mso-padding-alt:12px 32px;">
                  <a href="${appUrl}/admin/saques" style="color:#ffffff;font-size:13px;font-weight:600;text-decoration:none;display:inline-block;text-align:center;line-height:100%;">Processar saque</a>
                </td>
              </tr>
            </table>
          </div>
          <p style="font-size:12px;color:#a3a3a3;line-height:1.6;margin:0;">Acesse o painel admin para aprovar/rejeitar e efetuar o PIX.</p>
          <div style="border-top:1px solid #f0f0f0;padding-top:16px;margin-top:24px;">
            <p style="font-size:13px;color:#a3a3a3;margin:0;">Equipe Modify</p>
          </div>
        </td></tr>
        <tr><td style="padding:16px 24px;background:#fafafa;border-top:1px solid #f0f0f0;border-radius:0 0 12px 12px;text-align:center;">
          <a href="${appUrl}" style="color:#737373;font-size:11px;text-decoration:none;">modifybr.com.br</a>
          <p style="font-size:10px;color:#a3a3a3;margin-top:8px;margin-bottom:0;">Este é um email automático — não responda diretamente.</p>
          <p style="font-size:10px;color:#a3a3a3;margin-top:4px;margin-bottom:0;">© ${year} Modify</p>
        </td></tr>
      </table>
    </td></tr>
  </table>
</body>
</html>`;

    const text = `Nova solicitação de saque!\n\nAfiliado: ${userData?.first_name || "Afiliado"} (${userData?.email || "—"})\nCódigo: ${affiliate.referral_code || "—"}\nValor: ${formatBRL(amount)}\nChave PIX: ${withdrawal.pix_key}\nData: ${requestDate}\nSaldo restante: ${formatBRL(remainingBalance)}\n\nAcesse ${appUrl}/admin/saques para processar.\n\n---\nModify — modifybr.com.br`;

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
