/**
 * Edge Function: notify-admin-new-seller
 * Sends an email to contato@modifybr.com when a new seller registers,
 * with the brand summary and a link to the admin moderation queue.
 *
 * Called best-effort by `create-seller-user` after the seller profile is
 * fully populated. Failures here MUST NOT block signup.
 */

import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "npm:@supabase/supabase-js@2";

const ADMIN_EMAIL = "contato@modifybr.com";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Content-Type": "application/json",
};

function jsonResponse(body: object, status: number) {
  return new Response(JSON.stringify(body), { status, headers: corsHeaders });
}

function escapeHtml(text: string | null | undefined): string {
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
    const { seller_id } = await req.json();
    if (!seller_id) return jsonResponse({ error: "seller_id required" }, 400);

    // Fetch seller profile + user email
    const { data: seller, error: sellerErr } = await supabase
      .from("seller_profiles")
      .select("id, brand_name, bio, instagram_handle, category_key, slug, user_id, created_at")
      .eq("id", seller_id)
      .maybeSingle();

    if (sellerErr || !seller) {
      console.error("[notify-admin-new-seller] seller not found:", sellerErr);
      return jsonResponse({ error: "seller not found" }, 404);
    }

    const { data: userRow } = await supabase
      .from("users")
      .select("email, first_name, last_name")
      .eq("id", seller.user_id)
      .maybeSingle();

    const sellerEmail = userRow?.email ?? "—";
    const sellerName = [userRow?.first_name, userRow?.last_name].filter(Boolean).join(" ") || "—";

    const appUrl = Deno.env.get("APP_URL") || "https://www.modifybr.com.br";
    const adminUrl = `${appUrl}/admin/sellers?tab=pending`;
    const year = new Date().getFullYear();
    const requestDate = new Date(seller.created_at).toLocaleString("pt-BR", {
      timeZone: "America/Sao_Paulo",
      day: "2-digit",
      month: "2-digit",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });

    const brand = escapeHtml(seller.brand_name);
    const bio = escapeHtml(seller.bio);
    const instagram = escapeHtml(seller.instagram_handle);
    const category = escapeHtml(seller.category_key);

    const subject = `Nova loja aguardando aprovação: ${seller.brand_name ?? "(sem nome)"}`;

    const html = `<!DOCTYPE html>
<html lang="pt-BR">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Nova loja — Modify Admin</title>
</head>
<body style="margin:0;padding:0;background:#f5f5f5;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Arial,sans-serif;color:#1a1a1a;">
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
          <p style="font-size:20px;font-weight:700;color:#1a1a1a;margin:0 0 6px;">Nova loja aguardando aprovação</p>
          <p style="font-size:13px;color:#666;margin:0 0 20px;">Um novo cadastro de vendedor entrou na fila de moderação.</p>

          <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin:16px 0;">
            <tr>
              <td width="50%" style="width:50%;padding:3px 3px 3px 0;" valign="top">
                <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0"><tr><td bgcolor="#f9f9f9" style="border-radius:8px;padding:12px;">
                  <div style="font-size:9px;color:#737373;text-transform:uppercase;letter-spacing:1px;">Loja</div>
                  <div style="font-size:14px;font-weight:600;color:#1a1a1a;margin-top:4px;">${brand || "—"}</div>
                </td></tr></table>
              </td>
              <td width="50%" style="width:50%;padding:3px 0 3px 3px;" valign="top">
                <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0"><tr><td bgcolor="#f9f9f9" style="border-radius:8px;padding:12px;">
                  <div style="font-size:9px;color:#737373;text-transform:uppercase;letter-spacing:1px;">Categoria</div>
                  <div style="font-size:14px;font-weight:600;color:#1a1a1a;margin-top:4px;">${category || "—"}</div>
                </td></tr></table>
              </td>
            </tr>
            <tr>
              <td width="50%" style="width:50%;padding:3px 3px 3px 0;" valign="top">
                <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0"><tr><td bgcolor="#f9f9f9" style="border-radius:8px;padding:12px;">
                  <div style="font-size:9px;color:#737373;text-transform:uppercase;letter-spacing:1px;">Vendedor</div>
                  <div style="font-size:13px;font-weight:600;color:#1a1a1a;margin-top:4px;">${escapeHtml(sellerName)}</div>
                  <div style="font-size:12px;color:#666;margin-top:2px;">${escapeHtml(sellerEmail)}</div>
                </td></tr></table>
              </td>
              <td width="50%" style="width:50%;padding:3px 0 3px 3px;" valign="top">
                <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0"><tr><td bgcolor="#f9f9f9" style="border-radius:8px;padding:12px;">
                  <div style="font-size:9px;color:#737373;text-transform:uppercase;letter-spacing:1px;">Instagram</div>
                  <div style="font-size:13px;font-weight:600;color:#1a1a1a;margin-top:4px;">${instagram ? "@" + instagram : "—"}</div>
                </td></tr></table>
              </td>
            </tr>
          </table>

          ${bio ? `
          <div style="margin:16px 0;padding:12px;background:#f9f9f9;border-radius:8px;">
            <div style="font-size:9px;color:#737373;text-transform:uppercase;letter-spacing:1px;">Bio</div>
            <div style="font-size:13px;color:#333;margin-top:6px;line-height:1.5;">${bio}</div>
          </div>
          ` : ""}

          <p style="font-size:12px;color:#737373;margin:8px 0 20px;">Cadastrado em ${escapeHtml(requestDate)}</p>

          <table role="presentation" cellpadding="0" cellspacing="0" border="0" style="margin:24px 0;">
            <tr><td bgcolor="#e6a57e" style="border-radius:8px;">
              <a href="${adminUrl}" style="display:inline-block;padding:12px 24px;color:#ffffff;text-decoration:none;font-weight:600;font-size:14px;">
                Abrir fila de moderação
              </a>
            </td></tr>
          </table>
        </td></tr>
        <tr><td style="padding:18px 24px;background:#fafafa;border-top:1px solid #f0f0f0;text-align:center;">
          <p style="font-size:11px;color:#737373;margin:0;">Modify — modifybr.com.br</p>
          <p style="font-size:10px;color:#a3a3a3;margin-top:4px;margin-bottom:0;">© ${year} Modify</p>
        </td></tr>
      </table>
    </td></tr>
  </table>
</body>
</html>`;

    const text = `Nova loja aguardando aprovação

Loja: ${seller.brand_name ?? "—"}
Categoria: ${seller.category_key ?? "—"}
Vendedor: ${sellerName} (${sellerEmail})
Instagram: ${seller.instagram_handle ? "@" + seller.instagram_handle : "—"}
Bio: ${seller.bio ?? "—"}
Cadastrado em: ${requestDate}

Abra a fila de moderação: ${adminUrl}

---
Modify — modifybr.com.br`;

    try {
      await supabase.functions.invoke("send-email", {
        body: { to: ADMIN_EMAIL, subject, html, text },
      });
      console.log(`[notify-admin-new-seller] Email sent to ${ADMIN_EMAIL} for seller ${seller_id}`);
    } catch (emailErr) {
      console.error("[notify-admin-new-seller] Failed to send email:", emailErr);
      return jsonResponse({ error: "Failed to send email" }, 500);
    }

    return jsonResponse({ success: true, recipient: ADMIN_EMAIL }, 200);
  } catch (error) {
    console.error("[notify-admin-new-seller] Unexpected error:", error);
    return jsonResponse({ error: error instanceof Error ? error.message : "Internal error" }, 500);
  }
});
