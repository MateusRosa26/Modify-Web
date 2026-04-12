/**
 * Edge Function: mp-regenerate-pix
 * Public endpoint (anon) — authorized via pix_access_token.
 * Creates a new PIX payment for an order with expired PIX.
 */

import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "npm:@supabase/supabase-js@2";

const MP_PAYMENTS_URL = "https://api.mercadopago.com/v1/payments";
const MAX_REGENERATIONS = 5;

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
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") return jsonResponse({ error: "Method not allowed" }, 405);

  try {
    const { order_id, pix_access_token } = await req.json() as {
      order_id?: string;
      pix_access_token?: string;
    };

    if (!order_id || !pix_access_token) {
      return jsonResponse({ error: "Missing order_id or pix_access_token" }, 400);
    }

    const supabaseAdmin = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
    );

    // 1. Validate token + fetch order
    const { data: order, error: orderError } = await supabaseAdmin
      .from("orders")
      .select("id, seller_id, user_id, total_amount, subtotal, shipping_cost, discount_amount, mp_payment_id, payment_status, pix_regeneration_count, pix_access_token, coupon_code, platform_subsidy, seller_subsidy, order_number")
      .eq("id", order_id)
      .eq("pix_access_token", pix_access_token)
      .single();

    if (orderError || !order) {
      return jsonResponse({ error: "Pedido não encontrado" }, 404);
    }

    // 2. Check status allows regeneration
    if (order.payment_status !== "PENDING" && order.payment_status !== "FAILED") {
      return jsonResponse({ error: "Pedido já foi pago ou não permite regeneração" }, 400);
    }

    // 3. Check regeneration limit
    if (order.pix_regeneration_count >= MAX_REGENERATIONS) {
      return jsonResponse({ error: "Limite de regenerações atingido", remaining: 0 }, 429);
    }

    // 4. Get seller MP credentials
    const encKey = Deno.env.get("TOKENS_ENCRYPTION_KEY");
    if (!encKey) return jsonResponse({ error: "Server misconfigured" }, 500);

    const [credResult, feeResult] = await Promise.all([
      supabaseAdmin.rpc("get_decrypted_mp_credentials", {
        p_seller_id: order.seller_id,
        p_key: encKey,
      }),
      supabaseAdmin.rpc("get_seller_fee_percent", {
        seller_id_param: order.seller_id,
      }),
    ]);

    const { data: credentials, error: credError } = credResult;
    if (credError || !credentials || credentials.length === 0) {
      return jsonResponse({ error: "Vendedor não conectado ao Mercado Pago" }, 400);
    }

    const sellerAccessToken = (credentials[0] as { mp_access_token?: string }).mp_access_token;
    if (!sellerAccessToken) {
      return jsonResponse({ error: "Credenciais do vendedor inválidas" }, 400);
    }

    // 5. Cancel old payment (best effort)
    if (order.mp_payment_id) {
      try {
        await fetch(`${MP_PAYMENTS_URL}/${order.mp_payment_id}`, {
          method: "PUT",
          headers: {
            Authorization: `Bearer ${sellerAccessToken}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({ status: "cancelled" }),
        });
      } catch (cancelErr) {
        console.error("Erro ao cancelar pagamento anterior (non-blocking):", cancelErr);
      }
    }

    // 6. Calculate marketplace fee (replicates mp-process-payment logic exactly)
    const { data: feePercentData, error: feeError } = feeResult;
    if (feeError || feePercentData === null || feePercentData === undefined) {
      return jsonResponse({ error: "Falha ao obter configuração de taxa do vendedor" }, 500);
    }
    const feeRate = Number(feePercentData) / 100;
    const shippingCost = Number(order.shipping_cost) || 0;
    const totalAmount = Number(order.total_amount);
    const platformSubsidy = Number(order.platform_subsidy || 0);
    const sellerSubsidy = Number(order.seller_subsidy || 0);

    let platformFeeBase: number;
    if (sellerSubsidy > 0 && platformSubsidy === 0) {
      // Seller coupon: fee on original subtotal
      platformFeeBase = Number(order.subtotal) * feeRate;
    } else {
      // Platform coupon, 50/50, or no coupon
      const productSubtotal = totalAmount - shippingCost;
      platformFeeBase = Math.max(0, productSubtotal * feeRate - platformSubsidy);
    }
    const rawFee = shippingCost + platformFeeBase;
    const marketplaceFee = parseFloat(Math.min(rawFee, totalAmount - 0.01).toFixed(2));

    // 7. Fetch buyer email + CPF (CPF is required for PIX by Mercado Pago)
    const { data: buyer } = await supabaseAdmin
      .from("users")
      .select("email, cpf")
      .eq("id", order.user_id)
      .single();

    if (!buyer?.email) {
      return jsonResponse({ error: "Email do comprador não encontrado" }, 400);
    }
    if (!buyer?.cpf) {
      return jsonResponse({ error: "CPF do comprador não encontrado" }, 400);
    }

    // 8. Create new PIX payment
    const newRegenCount = order.pix_regeneration_count + 1;
    const idempotencyKey = `${order_id}-pix-${newRegenCount}`;
    const expiresAt = new Date(Date.now() + 60 * 60 * 1000).toISOString();

    const notificationUrl = Deno.env.get("MP_WEBHOOK_URL");

    const paymentPayload = {
      transaction_amount: totalAmount,
      application_fee: marketplaceFee,
      description: `Compra na Modify — Pedido #${order_id.substring(0, 8)}`,
      external_reference: order_id,
      payment_method_id: "pix",
      date_of_expiration: expiresAt,
      ...(notificationUrl ? { notification_url: notificationUrl } : {}),
      payer: {
        email: buyer.email,
        identification: { type: "CPF", number: buyer.cpf.replace(/\D/g, "") },
      },
    };

    const mpResponse = await fetch(MP_PAYMENTS_URL, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${sellerAccessToken}`,
        "Content-Type": "application/json",
        "X-Idempotency-Key": idempotencyKey,
      },
      body: JSON.stringify(paymentPayload),
    });

    const mpData = await mpResponse.json() as {
      id?: number;
      status?: string;
      point_of_interaction?: {
        transaction_data?: {
          qr_code?: string;
          qr_code_base64?: string;
          ticket_url?: string;
        };
      };
      message?: string;
      error?: string;
    };

    if (!mpResponse.ok || !mpData.point_of_interaction?.transaction_data) {
      console.error("Erro MP regenerate:", mpData);
      return jsonResponse({ error: mpData.message || "Erro ao gerar novo PIX" }, 422);
    }

    const txData = mpData.point_of_interaction.transaction_data;

    // 9. Update order with new PIX data
    const { error: updateErr } = await supabaseAdmin
      .from("orders")
      .update({
        mp_payment_id: String(mpData.id),
        pix_qr_code: txData.qr_code,
        pix_qr_code_base64: txData.qr_code_base64,
        pix_ticket_url: txData.ticket_url,
        pix_expires_at: expiresAt,
        pix_regeneration_count: newRegenCount,
        payment_status: "PENDING",
        status: "PENDING_PAYMENT",
        updated_at: new Date().toISOString(),
      })
      .eq("id", order_id);

    if (updateErr) {
      console.error("Erro ao atualizar pedido:", updateErr);
    }

    console.log(`PIX regenerado para pedido ${order_id} (tentativa ${newRegenCount})`);

    return jsonResponse({
      success: true,
      qr_code: txData.qr_code,
      qr_code_base64: txData.qr_code_base64,
      ticket_url: txData.ticket_url,
      expires_at: expiresAt,
      regenerations_remaining: MAX_REGENERATIONS - newRegenCount,
    }, 200);

  } catch (error) {
    console.error("Erro em mp-regenerate-pix:", error);
    return jsonResponse({ error: "Erro interno" }, 500);
  }
});
