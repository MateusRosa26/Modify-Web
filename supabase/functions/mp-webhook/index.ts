/**
 * Edge Function: mp-webhook
 * Receives Mercado Pago payment notifications (IPN/webhooks).
 * Handles: payment approved (PIX paid async), payment cancelled (PIX expired).
 * Security: validates x-signature HMAC + fetches payment from MP API as authoritative source.
 */

import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "npm:@supabase/supabase-js@2";
import { buyerPixExpiredTemplate } from '../_shared/email/templates/buyer-pix-expired.ts';
import { APP_URL } from '../_shared/email/layout.ts';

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
    // Parse URL query params for IPN format (legacy: ?id=X&topic=payment)
    const url = new URL(req.url);
    const queryId = url.searchParams.get("data.id") ?? url.searchParams.get("id");
    const queryTopic = url.searchParams.get("topic");

    const body = await req.json().catch(() => ({})) as {
      action?: string;
      type?: string;
      topic?: string;
      data?: { id?: string };
      id?: string | number;
    };

    // Resolve payment ID: webhook v2 body → query params → IPN body
    const paymentIdStr = String(body.data?.id ?? queryId ?? body.id ?? "");

    // Resolve action: webhook v2 uses "action", IPN uses "topic" in body or query
    const action = body.action ?? body.type ?? "";
    const topic = body.topic ?? queryTopic ?? "";

    // Accept: webhook v2 "payment.updated" OR IPN "payment" topic (covers both formats)
    const isPaymentNotification = action === "payment.updated" || topic === "payment";

    if (!isPaymentNotification || !paymentIdStr) {
      return jsonResponse({ received: true }, 200);
    }

    console.log(`Webhook recebido: action=${action} topic=${topic} paymentId=${paymentIdStr}`);

    // Validate HMAC signature (only for webhook v2 format; IPN doesn't send x-signature)
    if (action === "payment.updated") {
      const validSig = await validateSignature(req, paymentIdStr);
      if (!validSig) {
        console.error("Webhook signature inválida");
        return jsonResponse({ error: "Invalid signature" }, 401);
      }
    }

    const supabaseAdmin = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
    );

    // Find order by mp_payment_id (with retry for race condition: mp_payment_id may not be saved yet)
    let order: {
      id: string;
      seller_id: string;
      user_id: string;
      mp_payment_id: string;
      payment_status: string;
      order_number: string;
      total_amount: number;
      pix_access_token: string;
    } | null = null;

    for (let attempt = 0; attempt < 3; attempt++) {
      const { data, error: orderErr } = await supabaseAdmin
        .from("orders")
        .select("id, seller_id, user_id, mp_payment_id, payment_status, order_number, total_amount, pix_access_token")
        .eq("mp_payment_id", paymentIdStr)
        .single();

      if (!orderErr && data) {
        order = data;
        break;
      }

      if (attempt < 2) {
        console.log(`Pedido não encontrado para mp_payment_id=${paymentIdStr} — tentativa ${attempt + 1}/3, aguardando 2s`);
        await new Promise((r) => setTimeout(r, 2000));
      }
    }

    if (!order) {
      // Also try finding by external_reference (order_id) via MP API as last resort
      console.log(`Pedido não encontrado para mp_payment_id=${paymentIdStr} após 3 tentativas — pode ser pagamento stale após regeneração`);
      return jsonResponse({ received: true }, 200);
    }

    // Guard: already processed (PAID, FAILED, REFUNDED are terminal states)
    if (["PAID", "FAILED", "REFUNDED"].includes(order.payment_status)) {
      console.log(`Pedido ${order.id} já está ${order.payment_status} — ignorando webhook`);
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
      payment_type_id?: string;
    };

    console.log(`Webhook: payment ${paymentIdStr} status=${mpPayment.status} detail=${mpPayment.status_detail}`);

    if (mpPayment.status === "approved") {
      // Payment confirmed (PIX, credit card in_process→approved, debit 3DS, etc.)
      const paymentMethodMap: Record<string, string> = {
        credit_card: "CREDIT_CARD",
        debit_card: "DEBIT_CARD",
        account_money: "MERCADO_PAGO",
        ticket: "BANK_TRANSFER",
        bank_transfer: "BANK_TRANSFER",
      };
      const resolvedMethod = mpPayment.payment_type_id === "pix" ? "PIX"
        : paymentMethodMap[mpPayment.payment_type_id || ""] || undefined;

      const { data: updatedRows } = await supabaseAdmin
        .from("orders")
        .update({
          payment_status: "PAID",
          status: "PAYMENT_CONFIRMED",
          ...(resolvedMethod && { payment_method: resolvedMethod }),
          updated_at: new Date().toISOString(),
        })
        .eq("id", order.id)
        .eq("payment_status", "PENDING")
        .select("id");

      if (!updatedRows?.length) {
        console.log(`Pedido ${order.id} já foi atualizado por outro processo — ignorando`);
        return jsonResponse({ received: true }, 200);
      }

      console.log(`Pedido ${order.id} confirmado via webhook (${mpPayment.payment_type_id})`);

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

          const html = `<!DOCTYPE html><html lang="pt-BR"><head><meta charset="utf-8"><title>Pedido Confirmado</title><style>body{font-family:Arial,sans-serif;line-height:1.6;color:#333;margin:0}.container{max-width:600px;margin:0 auto;padding:20px}.header{background:#FAFAFA;padding:24px;text-align:center;border-radius:8px 8px 0 0}.content{padding:30px;background:#f9f9f9;border:1px solid #eee;border-top:4px solid #e6a57e}.footer{text-align:center;padding:20px;color:#666;font-size:14px}</style></head><body><div class="container"><div class="header"><p style="font-size:18px;font-weight:600;margin:0;">Pedido Confirmado!</p></div><div class="content"><h2>Olá, ${esc(nome)}!</h2><p>Seu pagamento foi confirmado. O pedido <strong>#${esc(numPedido)}</strong> da <strong>${esc(marca)}</strong> está sendo preparado.</p><div style="background:#e5e7eb;padding:15px;border-radius:6px;margin:16px 0;"><p><strong>Pedido:</strong> #${esc(numPedido)}</p><p><strong>Valor:</strong> R$ ${esc(valor)}</p></div></div><div class="footer"><p>© ${new Date().getFullYear()} Modify</p></div></div></body></html>`;
          const text = `Olá, ${nome}! Seu pagamento foi confirmado. Pedido #${numPedido} da ${marca} está sendo preparado. Valor: R$ ${valor}. Equipe Modify`;

          await supabaseAdmin.functions.invoke("send-email", {
            body: { to: buyer.email, subject: `Pedido #${numPedido} confirmado!`, html, text },
          });
        }
      } catch (e) {
        console.error("Erro ao enviar email de confirmação:", e);
      }

    } else if (mpPayment.status === "rejected") {
      // Payment rejected (fraud review denied, card rejected async, etc.)
      await supabaseAdmin
        .from("orders")
        .update({
          payment_status: "FAILED",
          updated_at: new Date().toISOString(),
        })
        .eq("id", order.id);

      console.log(`Pedido ${order.id} rejeitado via webhook (${mpPayment.status_detail})`);

    } else if (mpPayment.status === "cancelled") {
      // PIX expired or payment cancelled
      await supabaseAdmin
        .from("orders")
        .update({
          payment_status: "FAILED",
          updated_at: new Date().toISOString(),
        })
        .eq("id", order.id);

      console.log(`Pedido ${order.id} cancelado/expirado via webhook`);

      // Send PIX expired email
      try {
        const { data: buyer } = await supabaseAdmin
          .from("users")
          .select("first_name, last_name, email")
          .eq("id", order.user_id)
          .single();

        if (buyer?.email) {
          const nome = [buyer.first_name, buyer.last_name].filter(Boolean).join(" ") || "Cliente";
          const valor = Number(order.total_amount).toFixed(2).replace(".", ",");
          const pixPageUrl = `${APP_URL}/pedido/${order.id}/pix?token=${order.pix_access_token}`;

          const { subject, html, text } = buyerPixExpiredTemplate({
            nome_cliente: nome,
            numero_pedido: order.order_number,
            valor_total: valor,
            pix_page_url: pixPageUrl,
          });

          await supabaseAdmin.functions.invoke("send-email", {
            body: { to: buyer.email, subject, html, text },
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
