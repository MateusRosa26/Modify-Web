/**
 * Edge Function: get-payment-status
 * Authenticated endpoint — checks payment status for an order.
 * If the order is still PENDING and has an mp_payment_id, queries the
 * Mercado Pago API directly and updates the order if the status changed.
 * Used as a fallback when the mp-webhook is slow or fails (e.g. after 3DS challenge).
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
    // 1. Authenticate user
    const authHeader = req.headers.get("Authorization");
    if (!authHeader) return jsonResponse({ error: "Unauthorized" }, 401);

    const supabaseUser = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_ANON_KEY")!,
      { global: { headers: { Authorization: authHeader } } },
    );

    const { data: { user }, error: authError } = await supabaseUser.auth.getUser();
    if (authError || !user) return jsonResponse({ error: "Unauthorized" }, 401);

    // 2. Parse request
    const { order_id } = await req.json() as { order_id?: string };
    if (!order_id) return jsonResponse({ error: "order_id obrigatório" }, 400);

    // 3. Fetch order (validating user ownership)
    const supabaseAdmin = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
    );

    const { data: order, error: orderError } = await supabaseAdmin
      .from("orders")
      .select("id, seller_id, user_id, mp_payment_id, payment_status, order_number, total_amount")
      .eq("id", order_id)
      .eq("user_id", user.id)
      .single();

    if (orderError || !order) {
      return jsonResponse({ error: "Pedido não encontrado" }, 404);
    }

    // 4. If already in a terminal state, return immediately
    if (["PAID", "FAILED", "REFUNDED"].includes(order.payment_status)) {
      return jsonResponse({ success: true, payment_status: order.payment_status }, 200);
    }

    // 5. If PENDING and has mp_payment_id, query MP API directly
    if (order.payment_status === "PENDING" && order.mp_payment_id) {
      const encKey = Deno.env.get("TOKENS_ENCRYPTION_KEY");
      if (!encKey) {
        console.error("TOKENS_ENCRYPTION_KEY não configurada");
        return jsonResponse({ success: true, payment_status: order.payment_status }, 200);
      }

      const { data: credentials } = await supabaseAdmin.rpc("get_decrypted_mp_credentials", {
        p_seller_id: order.seller_id,
        p_key: encKey,
      });

      const sellerAccessToken = (credentials?.[0] as { mp_access_token?: string })?.mp_access_token;
      if (!sellerAccessToken) {
        console.error(`Credenciais do vendedor ${order.seller_id} não encontradas`);
        return jsonResponse({ success: true, payment_status: order.payment_status }, 200);
      }

      // Fetch authoritative payment status from MP
      const mpRes = await fetch(`${MP_PAYMENTS_URL}/${order.mp_payment_id}`, {
        headers: { Authorization: `Bearer ${sellerAccessToken}` },
      });

      if (mpRes.ok) {
        const mpPayment = await mpRes.json() as {
          status: string;
          status_detail?: string;
          payment_type_id?: string;
        };

        console.log(`get-payment-status: order=${order.id} mp_status=${mpPayment.status} detail=${mpPayment.status_detail}`);

        if (mpPayment.status === "approved") {
          const paymentMethodMap: Record<string, string> = {
            credit_card: "CREDIT_CARD",
            debit_card: "DEBIT_CARD",
            account_money: "MERCADO_PAGO",
            ticket: "BANK_TRANSFER",
            bank_transfer: "BANK_TRANSFER",
          };
          const resolvedMethod = mpPayment.payment_type_id === "pix"
            ? "PIX"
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

          if (updatedRows?.length) {
            console.log(`Pedido ${order.id} confirmado via get-payment-status fallback`);

            // Send notification emails (fire-and-forget)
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
          }

          return jsonResponse({ success: true, payment_status: "PAID" }, 200);

        } else if (mpPayment.status === "rejected" || mpPayment.status === "cancelled") {
          await supabaseAdmin
            .from("orders")
            .update({
              payment_status: "FAILED",
              updated_at: new Date().toISOString(),
            })
            .eq("id", order.id)
            .eq("payment_status", "PENDING");

          console.log(`Pedido ${order.id} ${mpPayment.status} via get-payment-status fallback`);
          return jsonResponse({ success: true, payment_status: "FAILED" }, 200);
        }

        // Still pending/in_process at MP — return current DB status
        return jsonResponse({ success: true, payment_status: order.payment_status }, 200);
      } else {
        console.error(`Erro ao buscar pagamento ${order.mp_payment_id} no MP: ${mpRes.status}`);
      }
    }

    // 6. Return current DB status as-is
    return jsonResponse({ success: true, payment_status: order.payment_status }, 200);

  } catch (err) {
    console.error("Erro em get-payment-status:", err);
    return jsonResponse({ error: "Erro interno" }, 500);
  }
});
