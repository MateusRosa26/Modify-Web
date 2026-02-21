/**
 * Edge Function: mp-refund-payment
 * Estorno de pagamento Mercado Pago (total ou parcial).
 * Requer usuário autenticado como seller da ordem ou admin.
 * Inclui CORS para chamadas do front (ex.: www.modifybr.com.br).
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

interface RefundPaymentRequest {
  order_id: string;
  amount?: number;
}

function jsonResponse(body: object, status: number): Response {
  return new Response(JSON.stringify(body), { status, headers: corsHeaders });
}

Deno.serve(async (req) => {
  // CORS preflight
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  try {
    if (req.method !== "POST") {
      return jsonResponse({ error: "Method not allowed" }, 405);
    }

    const authHeader = req.headers.get("Authorization");
    if (!authHeader) {
      return jsonResponse({ error: "Unauthorized" }, 401);
    }

    const supabase = createClient(
      Deno.env.get("SUPABASE_URL") ?? "",
      Deno.env.get("SUPABASE_ANON_KEY") ?? "",
      {
        global: { headers: { Authorization: authHeader } },
      }
    );

    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();
    if (authError || !user) {
      console.error("Auth error:", authError);
      return jsonResponse({ error: "Unauthorized" }, 401);
    }

    const body = (await req.json()) as RefundPaymentRequest;
    const { order_id, amount } = body;

    console.log("Refund payment request:", {
      order_id,
      amount,
      user_id: user.id,
      is_partial: amount !== undefined && amount > 0,
    });

    if (!order_id) {
      return jsonResponse({ error: "Missing required field: order_id" }, 400);
    }

    if (amount !== undefined && (amount <= 0 || !Number.isFinite(amount))) {
      return jsonResponse(
        { error: "Invalid amount. Must be a positive number." },
        400
      );
    }

    const supabaseAdmin = createClient(
      Deno.env.get("SUPABASE_URL") ?? "",
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? ""
    );

    const { data: order, error: orderError } = await supabaseAdmin
      .from("orders")
      .select("id, seller_id, mp_payment_id, status, payment_status, total_amount")
      .eq("id", order_id)
      .single();

    if (orderError || !order) {
      console.error("Order not found:", { order_id, error: orderError });
      return jsonResponse({ error: "Order not found" }, 404);
    }

    const { data: sellerProfile } = await supabaseAdmin
      .from("seller_profiles")
      .select("user_id")
      .eq("id", order.seller_id)
      .single();

    const isSeller = sellerProfile?.user_id === user.id;
    const isAdmin =
      user.user_metadata?.role === "admin" ||
      user.email?.endsWith("@modify.com");

    if (!isSeller && !isAdmin) {
      console.error("Unauthorized: user is not the seller or admin", {
        user_id: user.id,
        seller_user_id: sellerProfile?.user_id,
        order_seller_id: order.seller_id,
      });
      return jsonResponse(
        {
          error:
            "Unauthorized: You can only refund orders from your own store",
        },
        403
      );
    }

    if (!order.mp_payment_id) {
      return jsonResponse(
        { error: "Order does not have a payment ID from Mercado Pago" },
        400
      );
    }

    if (
      amount !== undefined &&
      Number(amount) > Number(order.total_amount)
    ) {
      return jsonResponse(
        {
          error: `Refund amount (${amount}) cannot exceed order total (${order.total_amount})`,
        },
        400
      );
    }

    const encKey = Deno.env.get("TOKENS_ENCRYPTION_KEY");
    if (!encKey) {
      console.error("TOKENS_ENCRYPTION_KEY not configured");
      return jsonResponse(
        { error: "Server misconfigured: encryption key not set" },
        500
      );
    }

    const { data: credentials, error: credError } = await supabaseAdmin.rpc(
      "get_decrypted_mp_credentials",
      { p_seller_id: order.seller_id, p_key: encKey }
    );

    if (credError || !credentials || credentials.length === 0) {
      console.error("Seller credential not found:", credError);
      return jsonResponse(
        { error: "Seller not connected to Mercado Pago" },
        400
      );
    }

    const credential = credentials[0] as {
      status?: string;
      token_expires_at?: string;
      mp_access_token?: string;
    };

    if (
      credential.status === "expired" ||
      credential.status === "revoked"
    ) {
      return jsonResponse(
        {
          error:
            "Seller Mercado Pago token expired or revoked. Please reconnect.",
          status: credential.status,
        },
        400
      );
    }

    if (credential.token_expires_at) {
      const expiresAt = new Date(credential.token_expires_at);
      if (expiresAt < new Date()) {
        console.error("Token expired:", {
          expires_at: credential.token_expires_at,
        });
        return jsonResponse(
          {
            error:
              "Seller Mercado Pago token expired. Please reconnect.",
          },
          400
        );
      }
    }

    const mpAccessToken = credential.mp_access_token;
    const paymentId = String(order.mp_payment_id);

    const mpPaymentResponse = await fetch(
      `${MP_PAYMENTS_URL}/${paymentId}`,
      {
        method: "GET",
        headers: {
          Authorization: `Bearer ${mpAccessToken}`,
          "Content-Type": "application/json",
        },
      }
    );

    if (!mpPaymentResponse.ok) {
      const errorData = await mpPaymentResponse.json();
      console.error("Failed to fetch payment from MP:", {
        status: mpPaymentResponse.status,
        error: errorData,
      });
      return jsonResponse(
        {
          error: "Failed to fetch payment status from Mercado Pago",
          details: errorData,
          mp_status: mpPaymentResponse.status,
        },
        mpPaymentResponse.status
      );
    }

    const mpPayment = (await mpPaymentResponse.json()) as {
      status: string;
      transaction_amount?: number;
      transaction_amount_refunded?: number;
    };
    const mpPaymentStatus = mpPayment.status;

    console.log("Current MP payment status:", {
      payment_id: paymentId,
      status: mpPaymentStatus,
    });

    if (mpPaymentStatus !== "approved") {
      return jsonResponse(
        {
          error: `Payment cannot be refunded. Current status: ${mpPaymentStatus}. Only approved payments can be refunded.`,
          current_status: mpPaymentStatus,
        },
        400
      );
    }

    const refundedAmount = mpPayment.transaction_amount_refunded ?? 0;
    const totalAmount =
      mpPayment.transaction_amount ?? Number(order.total_amount);

    if (refundedAmount >= totalAmount) {
      return jsonResponse(
        {
          error: "Payment has already been fully refunded",
          refunded_amount: refundedAmount,
          total_amount: totalAmount,
        },
        400
      );
    }

    const refundAmount =
      amount !== undefined ? amount : totalAmount - refundedAmount;
    const remainingAmount = totalAmount - refundedAmount;

    if (refundAmount > remainingAmount) {
      return jsonResponse(
        {
          error: `Refund amount (${refundAmount}) exceeds remaining refundable amount (${remainingAmount})`,
          refundable_amount: remainingAmount,
        },
        400
      );
    }

    const idempotencyKey = crypto.randomUUID();
    console.log("Creating refund at Mercado Pago...", {
      payment_id: paymentId,
      refund_amount: refundAmount,
      is_partial: refundAmount < totalAmount,
      idempotency_key: idempotencyKey,
    });

    const refundPayload: { amount?: number } = {};
    if (amount !== undefined) {
      refundPayload.amount = refundAmount;
    }

    const mpRefundResponse = await fetch(
      `${MP_PAYMENTS_URL}/${paymentId}/refunds`,
      {
        method: "POST",
        headers: {
          Authorization: `Bearer ${mpAccessToken}`,
          "Content-Type": "application/json",
          "X-Idempotency-Key": idempotencyKey,
          "X-Render-In-Process-Refunds": "true",
        },
        body: JSON.stringify(refundPayload),
      }
    );

    if (!mpRefundResponse.ok) {
      const errorData = (await mpRefundResponse.json()) as Record<string, unknown> & { message?: string; cause?: Array<{ description?: string }> };
      console.error("Mercado Pago refund error:", {
        status: mpRefundResponse.status,
        error: errorData,
      });
      const mpMessage =
        typeof errorData?.message === "string"
          ? errorData.message
          : Array.isArray(errorData?.cause) && errorData.cause[0]?.description
            ? String(errorData.cause[0].description)
            : errorData?.error != null
              ? String(errorData.error)
              : null;
      const errorMessage = mpMessage
        ? `Falha ao estornar no Mercado Pago: ${mpMessage}`
        : "Falha ao estornar no Mercado Pago. Verifique o pagamento no painel do MP.";
      return jsonResponse(
        {
          error: errorMessage,
          details: errorData,
          mp_status: mpRefundResponse.status,
        },
        mpRefundResponse.status
      );
    }

    const refundData = (await mpRefundResponse.json()) as {
      id: number;
      amount: number;
      status: string;
    };
    console.log("Refund created successfully:", {
      refund_id: refundData.id,
      payment_id: paymentId,
      refund_amount: refundData.amount,
      refund_status: refundData.status,
    });

    const isFullRefund = refundAmount >= totalAmount;
    const newOrderStatus = isFullRefund ? "REFUNDED" : order.status;
    const newPaymentStatus = isFullRefund
      ? "REFUNDED"
      : "PARTIALLY_REFUNDED";

    const updateData: Record<string, unknown> = {
      payment_status: newPaymentStatus,
      updated_at: new Date().toISOString(),
    };
    if (isFullRefund) {
      updateData.status = newOrderStatus;
    }

    const { error: updateError } = await supabaseAdmin
      .from("orders")
      .update(updateData)
      .eq("id", order_id);

    if (updateError) {
      console.error("Failed to update order:", updateError);
    }

    return jsonResponse(
      {
        success: true,
        order_id: order_id,
        payment_id: paymentId,
        refund_id: refundData.id,
        refund_amount: refundData.amount,
        refund_status: refundData.status,
        is_partial: !isFullRefund,
        message: isFullRefund
          ? "Payment fully refunded"
          : "Payment partially refunded",
      },
      200
    );
  } catch (error) {
    console.error("Error in mp-refund-payment:", error);
    return jsonResponse(
      {
        error:
          error instanceof Error ? error.message : "Internal server error",
        stack: error instanceof Error ? error.stack : undefined,
      },
      500
    );
  }
});
