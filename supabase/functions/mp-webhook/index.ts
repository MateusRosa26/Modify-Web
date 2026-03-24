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
          .select("first_name, last_name, email")
          .eq("id", order.user_id)
          .single();

        if (buyer?.email) {
          const { data: sellerProfile } = await supabaseAdmin
            .from("seller_profiles")
            .select("store_name")
            .eq("id", order.seller_id)
            .single();

          const esc = (s: string) => String(s ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
          const nome = [buyer.first_name, buyer.last_name].filter(Boolean).join(" ") || "Cliente";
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
          .select("first_name, last_name, email")
          .eq("id", order.user_id)
          .single();

        if (buyer?.email) {
          const esc = (s: string) => String(s ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
          const nome = [buyer.first_name, buyer.last_name].filter(Boolean).join(" ") || "Cliente";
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
