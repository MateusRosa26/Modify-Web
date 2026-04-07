/**
 * Edge Function: get-pix-status
 * Public endpoint (no auth required) — validates via pix_access_token.
 * Returns PIX order data for the dedicated payment page.
 *
 * Fallback: when order is still PENDING, polls Mercado Pago API directly
 * and updates the order if payment was already approved.
 * This ensures payment confirmation even if the webhook fails or is delayed.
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

    // deno-lint-ignore no-explicit-any
    const order = data[0] as Record<string, any>;

    // Fallback: if order is still PENDING and has a mp_payment_id, check MP API directly
    if (order.payment_status === "PENDING" && order.mp_payment_id) {
      try {
        const encKey = Deno.env.get("TOKENS_ENCRYPTION_KEY");
        if (encKey && order.seller_id) {
          const { data: credentials } = await supabaseAdmin.rpc("get_decrypted_mp_credentials", {
            p_seller_id: order.seller_id,
            p_key: encKey,
          });

          // deno-lint-ignore no-explicit-any
          const sellerAccessToken = (credentials?.[0] as any)?.mp_access_token;

          if (sellerAccessToken) {
            const mpRes = await fetch(`${MP_PAYMENTS_URL}/${order.mp_payment_id}`, {
              headers: { Authorization: `Bearer ${sellerAccessToken}` },
            });

            if (mpRes.ok) {
              const mpPayment = await mpRes.json() as {
                status: string;
                status_detail?: string;
                payment_type_id?: string;
              };

              console.log(`get-pix-status fallback: payment ${order.mp_payment_id} status=${mpPayment.status}`);

              if (mpPayment.status === "approved") {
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
                  .eq("id", order_id)
                  .eq("payment_status", "PENDING")
                  .select("id");

                if (updatedRows?.length) {
                  console.log(`get-pix-status: pedido ${order_id} confirmado via fallback polling MP`);

                  // Trigger seller notification (fire-and-forget)
                  supabaseAdmin.functions.invoke("notify-seller-new-sale", {
                    body: {
                      type: "UPDATE",
                      table: "orders",
                      record: { id: order_id, seller_id: order.seller_id, payment_status: "PAID", status: "PAYMENT_CONFIRMED" },
                      old_record: { payment_status: "PENDING" },
                    },
                  }).catch((e: unknown) => console.error("Erro ao notificar vendedor (fallback):", e));

                  order.payment_status = "PAID";
                }
              } else if (mpPayment.status === "rejected" || mpPayment.status === "cancelled") {
                await supabaseAdmin
                  .from("orders")
                  .update({
                    payment_status: "FAILED",
                    updated_at: new Date().toISOString(),
                  })
                  .eq("id", order_id)
                  .eq("payment_status", "PENDING");

                console.log(`get-pix-status: pedido ${order_id} marcado FAILED via fallback (MP status: ${mpPayment.status})`);
                order.payment_status = "FAILED";
              }
            }
          }
        }
      } catch (fallbackErr) {
        console.error("get-pix-status fallback error:", fallbackErr);
      }
    }

    return jsonResponse({ success: true, order }, 200);
  } catch (err) {
    console.error("Erro em get-pix-status:", err);
    return jsonResponse({ error: "Erro interno" }, 500);
  }
});
