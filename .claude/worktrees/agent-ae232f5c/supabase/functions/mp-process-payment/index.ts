// supabase/functions/mp-process-payment/index.ts
import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "npm:@supabase/supabase-js@2";
import { buyerPixPendingTemplate } from '../_shared/email/templates/buyer-pix-pending.ts';
import { APP_URL } from '../_shared/email/layout.ts';

const MP_PAYMENTS_URL = "https://api.mercadopago.com/v1/payments";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Content-Type": "application/json",
};

interface ProcessPaymentRequest {
  order_id: string;
  payment_type: "credit_card" | "debit_card" | "pix" | "boleto";
  // Cartão (obrigatório se payment_type === "credit_card" ou "debit_card")
  token?: string;
  payment_method_id?: string;
  issuer_id?: string;
  installments?: number;
  // Dados do pagador
  payer_email: string;
  payer_cpf?: string;        // obrigatório para Pix e Boleto
  payer_first_name?: string; // obrigatório para Boleto
  payer_last_name?: string;  // obrigatório para Boleto
}

function jsonResponse(body: object, status: number): Response {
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
    // 1. Autenticar comprador
    const authHeader = req.headers.get("Authorization");
    if (!authHeader) return jsonResponse({ error: "Unauthorized" }, 401);

    const supabase = createClient(
      Deno.env.get("SUPABASE_URL") ?? "",
      Deno.env.get("SUPABASE_ANON_KEY") ?? "",
      { global: { headers: { Authorization: authHeader } } }
    );

    const { data: { user }, error: authError } = await supabase.auth.getUser();
    if (authError || !user) return jsonResponse({ error: "Unauthorized" }, 401);

    const body = await req.json() as ProcessPaymentRequest;
    const { order_id, payment_type, token, payment_method_id, issuer_id,
            installments, payer_email, payer_cpf, payer_first_name, payer_last_name } = body;

    // Validações básicas
    if (!order_id) return jsonResponse({ error: "order_id obrigatório" }, 400);
    if (!payment_type) return jsonResponse({ error: "payment_type obrigatório" }, 400);
    if ((payment_type === "credit_card" || payment_type === "debit_card") && !token) {
      return jsonResponse({ error: "token obrigatório para cartão" }, 400);
    }
    if ((payment_type === "credit_card" || payment_type === "debit_card") && !payment_method_id) {
      return jsonResponse({ error: "payment_method_id obrigatório para cartão" }, 400);
    }
    if ((payment_type === "pix" || payment_type === "boleto") && !payer_cpf) {
      return jsonResponse({ error: "payer_cpf obrigatório para Pix e Boleto" }, 400);
    }

    // 2. Buscar pedido e validar ownership
    const supabaseAdmin = createClient(
      Deno.env.get("SUPABASE_URL") ?? "",
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? ""
    );

    const { data: order, error: orderError } = await supabaseAdmin
      .from("orders")
      .select("id, seller_id, total_amount, subtotal, shipping_cost, discount_amount, payment_status, mp_payment_id, coupon_code, platform_subsidy, seller_subsidy")
      .eq("id", order_id)
      .eq("user_id", user.id)  // valida ownership
      .single();

    if (orderError || !order) {
      return jsonResponse({ error: "Pedido não encontrado" }, 404);
    }

    if (order.payment_status !== "PENDING") {
      return jsonResponse({ error: `Pedido já possui pagamento com status: ${order.payment_status}` }, 400);
    }

    // 2b. Proteção contra pagamento duplo: mp_payment_id preenchido = pagamento já criado
    if (order.mp_payment_id) {
      return jsonResponse({ error: "Pagamento já está sendo processado. Aguarde." }, 409);
    }

    // 3. Buscar credenciais do vendedor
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

    const credential = credentials[0] as {
      status?: string;
      mp_access_token?: string;
      token_expires_at?: string;
    };

    if (credential.status === "expired" || credential.status === "revoked") {
      return jsonResponse({ error: "Token do vendedor expirado. Vendedor deve reconectar o MP." }, 400);
    }
    if (credential.token_expires_at && new Date(credential.token_expires_at) < new Date()) {
      return jsonResponse({ error: "Token do vendedor expirado." }, 400);
    }

    const sellerAccessToken = credential.mp_access_token!;

    // 4. Calcular split payment
    // application_fee = frete + (taxa_plataforma × subtotal_produto_com_desconto)
    const { data: feePercentData, error: feeError } = feeResult;
    if (feeError || feePercentData === null || feePercentData === undefined) {
      console.error("Erro ao buscar fee do vendedor:", { seller_id: order.seller_id, error: feeError });
      return jsonResponse({ error: "Falha ao obter configuração de taxa do vendedor" }, 500);
    }
    const feeRate = Number(feePercentData) / 100;
    const shippingCost = Number(order.shipping_cost) || 0;
    const totalAmount = Number(order.total_amount);
    const platformSubsidy = Number(order.platform_subsidy) || 0;
    const sellerSubsidy = Number(order.seller_subsidy) || 0;

    let platformFeeBase: number;

    if (sellerSubsidy > 0 && platformSubsidy === 0) {
      // Cupom do vendedor: plataforma cobra fee sobre subtotal ORIGINAL (antes do desconto)
      // order.subtotal = subtotal original antes do desconto (contrato semântico mantido em useCreateOrder)
      platformFeeBase = Number(order.subtotal) * feeRate;
    } else {
      // Cupom da plataforma, cupom 50/50 (admin), ou sem cupom
      // Plataforma cobra fee sobre subtotal com desconto, depois reduz pelo subsídio da plataforma
      const productSubtotal = totalAmount - shippingCost;
      platformFeeBase = Math.max(0, productSubtotal * feeRate - platformSubsidy);
    }

    // Garantir que marketplace_fee nunca exceda transaction_amount (limite MP)
    const rawFee = shippingCost + platformFeeBase;
    const marketplaceFee = parseFloat(Math.min(rawFee, totalAmount - 0.01).toFixed(2));

    console.log("Split payment calculado:", {
      total_amount: totalAmount,
      original_subtotal: order.subtotal,
      shipping_cost: shippingCost,
      platform_fee_rate: feeRate,
      platform_subsidy: platformSubsidy,
      seller_subsidy: sellerSubsidy,
      platform_fee_base: platformFeeBase,
      application_fee: marketplaceFee,
    });

    // 5. Montar payload do pagamento
    // Idempotency key derivada do order_id para que retries não criem pagamentos duplicados (M-2)
    const idempotencyKey = payment_type === "pix"
      ? `${order_id}-pix-0`
      : `${order_id}-${payment_type}`;
    const notificationUrl = Deno.env.get("MP_WEBHOOK_URL");
    if (!notificationUrl) {
      console.error("MP_WEBHOOK_URL não configurada — notificações de status não chegarão");
    }

    // deno-lint-ignore no-explicit-any
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const paymentPayload: Record<string, any> = {
      transaction_amount: totalAmount,
      application_fee: marketplaceFee,
      description: `Compra na Modify — Pedido #${order_id.substring(0, 8)}`,
      external_reference: order_id,
      ...(notificationUrl ? { notification_url: notificationUrl } : {}),
      payer: {
        email: payer_email,
      },
    };

    // CPF é obrigatório no Brasil para TODOS os tipos de pagamento com cartão
    if ((payment_type === "credit_card" || payment_type === "debit_card") && payer_cpf) {
      paymentPayload.payer.identification = { type: "CPF", number: payer_cpf.replace(/\D/g, "") };
    }

    if (payment_type === "credit_card") {
      paymentPayload.token = token;
      paymentPayload.payment_method_id = payment_method_id;
      paymentPayload.issuer_id = issuer_id;
      paymentPayload.installments = installments ?? 1;
      // binary_mode=false + three_d_secure_mode="optional": permite 3DS quando necessário
      // binary_mode=true é incompatível com 3DS — rejeita imediatamente se banco exigir challenge
      paymentPayload.three_d_secure_mode = "optional";
      paymentPayload.binary_mode = false;
    } else if (payment_type === "debit_card") {
      paymentPayload.token = token;
      paymentPayload.payment_method_id = payment_method_id;
      paymentPayload.issuer_id = issuer_id;
      paymentPayload.installments = 1; // débito não suporta parcelamento
      // "optional" é o valor correto — "mandatory" não existe na API do MP
      paymentPayload.three_d_secure_mode = "optional";
      paymentPayload.binary_mode = false;
    } else if (payment_type === "pix") {
      paymentPayload.payment_method_id = "pix";
      paymentPayload.payer.identification = { type: "CPF", number: payer_cpf!.replace(/\D/g, "") };
      paymentPayload.date_of_expiration = new Date(Date.now() + 60 * 60 * 1000).toISOString();
    } else if (payment_type === "boleto") {
      paymentPayload.payment_method_id = "bolbradesco";
      paymentPayload.payer.first_name = payer_first_name ?? "";
      paymentPayload.payer.last_name = payer_last_name ?? "";
      paymentPayload.payer.identification = { type: "CPF", number: payer_cpf!.replace(/\D/g, "") };
    }

    // 6. Chamar API do MercadoPago
    console.log("Criando pagamento no MP:", {
      payment_type,
      payment_method_id: paymentPayload.payment_method_id,
      issuer_id: paymentPayload.issuer_id,
      token: paymentPayload.token ? `${paymentPayload.token.substring(0, 8)}...` : null,
      total_amount: totalAmount,
      marketplace_fee: marketplaceFee,
      order_id,
    });

    // Defesa extra: garantir que payment_method_id nunca chega como null/undefined no payload do MP
    if ((payment_type === "credit_card" || payment_type === "debit_card") && !paymentPayload.payment_method_id) {
      return jsonResponse({ error: `payment_method_id resolveu para ${paymentPayload.payment_method_id} — cartão não suportado` }, 400);
    }

    // Remover campos com valor undefined/null — MP rejeita campos nulos explícitos (422)
    if (paymentPayload.issuer_id == null) delete paymentPayload.issuer_id;
    if (paymentPayload.payment_method_id == null) delete paymentPayload.payment_method_id;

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
      status_detail?: string;
      three_ds_info?: {
        external_resource_url?: string;
        creq?: string;
        acs_url?: string;
        threeds_server_transaction_id?: string;
        ds_transaction_id?: string;
      };
      point_of_interaction?: {
        transaction_data?: {
          qr_code?: string;
          qr_code_base64?: string;
          ticket_url?: string;
        };
      };
      transaction_details?: {
        external_resource_url?: string;
      };
      barcode?: { content?: string };
      error?: string;
      message?: string;
      cause?: Array<{ description?: string; code?: number }>;
    };

    if (!mpResponse.ok) {
      const errorMsg = mpData.message
        ?? mpData.cause?.[0]?.description
        ?? mpData.error
        ?? "Erro ao processar pagamento no Mercado Pago";
      console.error("Erro MP:", { status: mpResponse.status, data: mpData });

      // Mark order as FAILED so it doesn't linger as PENDING for the seller
      await supabaseAdmin
        .from("orders")
        .update({ payment_status: "FAILED", updated_at: new Date().toISOString() })
        .eq("id", order_id);

      return jsonResponse({ error: errorMsg, details: mpData, mp_status: mpResponse.status }, 422);
    }

    const paymentId = mpData.id!;
    const paymentStatus = mpData.status!;

    // 7. Salvar mp_payment_id e marketplace_fee no pedido
    // Update condicional: só atualiza se ainda PENDING (webhook pode ter chegado antes)
    const { error: updateError } = await supabaseAdmin
      .from("orders")
      .update({
        mp_payment_id: String(paymentId),
        mp_marketplace_fee: marketplaceFee,
        payment_method: payment_type === "credit_card" ? "CREDIT_CARD"
          : payment_type === "debit_card" ? "DEBIT_CARD"
          : payment_type === "pix" ? "PIX"
          : payment_type === "boleto" ? "BANK_TRANSFER"
          : "MERCADO_PAGO",
        payment_status: paymentStatus === "approved" ? "PAID" : paymentStatus === "rejected" ? "FAILED" : "PENDING",
        status: paymentStatus === "approved" ? "PAYMENT_CONFIRMED" : "PENDING_PAYMENT",
        updated_at: new Date().toISOString(),
      })
      .eq("id", order_id)
      .eq("payment_status", "PENDING");

    if (updateError) {
      console.error("Erro ao atualizar pedido:", updateError);
      // Não falhar o request — o webhook vai atualizar depois
    }

    // 7b. Salvar dados PIX no pedido (se aplicável)
    if (payment_type === "pix" && mpData.point_of_interaction?.transaction_data) {
      const txData = mpData.point_of_interaction.transaction_data;
      const pixExpiresAt = paymentPayload.date_of_expiration;

      const { error: pixUpdateError } = await supabaseAdmin
        .from("orders")
        .update({
          pix_qr_code: txData.qr_code,
          pix_qr_code_base64: txData.qr_code_base64,
          pix_ticket_url: txData.ticket_url,
          pix_expires_at: pixExpiresAt,
        })
        .eq("id", order_id);

      if (pixUpdateError) {
        console.error("Erro ao salvar dados PIX:", pixUpdateError);
      }

      // 7c. Enviar e-mail de PIX pendente ao comprador
      try {
        const [buyerResult, orderDataResult] = await Promise.all([
          supabaseAdmin.from("users").select("first_name, last_name").eq("id", user.id).single(),
          supabaseAdmin.from("orders").select("order_number, total_amount, pix_access_token").eq("id", order_id).single(),
        ]);

        const buyerName = [buyerResult.data?.first_name, buyerResult.data?.last_name].filter(Boolean).join(" ") || "Cliente";
        const orderNumber = orderDataResult.data?.order_number || order_id.substring(0, 8);
        const orderTotal = Number(orderDataResult.data?.total_amount || totalAmount);
        const pixAccessToken = orderDataResult.data?.pix_access_token || "";

        const { subject, html, text } = buyerPixPendingTemplate({
          nome_cliente: buyerName,
          numero_pedido: orderNumber,
          valor_total: orderTotal.toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 }),
          pix_qr_code: txData.qr_code || "",
          pix_ticket_url: txData.ticket_url || "",
          pix_expires_at: pixExpiresAt,
          pix_page_url: `${APP_URL}/pedido/${order_id}/pix?token=${pixAccessToken}`,
        });

        await supabaseAdmin.functions.invoke("send-email", {
          body: { to: payer_email, subject, html, text },
        });

        console.log("E-mail PIX pendente enviado para:", payer_email);
      } catch (emailError) {
        console.error("Erro ao enviar e-mail PIX pendente (não-bloqueante):", emailError);
      }
    }

    // 8. Montar resposta por tipo de pagamento
    const responseData: Record<string, unknown> = {
      success: true,
      payment_id: paymentId,
      status: paymentStatus,
      status_detail: mpData.status_detail,
      order_id,
    };

    if (mpData.three_ds_info?.external_resource_url) {
      responseData.three_ds_info = mpData.three_ds_info;
    }

    if (payment_type === "pix" && mpData.point_of_interaction?.transaction_data) {
      const txData = mpData.point_of_interaction.transaction_data;
      responseData.qr_code = txData.qr_code;
      responseData.qr_code_base64 = txData.qr_code_base64;
      responseData.ticket_url = txData.ticket_url;
    }

    if (payment_type === "boleto") {
      responseData.ticket_url = mpData.transaction_details?.external_resource_url
        ?? mpData.point_of_interaction?.transaction_data?.ticket_url;
      responseData.barcode = mpData.barcode?.content;
    }

    console.log("Pagamento criado com sucesso:", { payment_id: paymentId, status: paymentStatus });
    return jsonResponse(responseData, 200);

  } catch (error) {
    console.error("Erro em mp-process-payment:", error);

    return jsonResponse({
      error: error instanceof Error ? error.message : "Erro interno do servidor",
    }, 500);
  }
});
