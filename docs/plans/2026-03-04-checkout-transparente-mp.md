# Checkout Transparente MercadoPago — Plano de Implementação

> **For Claude:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** Implementar Checkout Transparente do MercadoPago em paralelo ao Checkout Pro existente, disponível em `/checkout-v2` para testes, sem tocar no fluxo atual.

**Architecture:** Nova edge function `mp-process-payment` processa pagamentos transparentes usando o OAuth token do vendedor (já armazenado e renovado por cron). Split payment via `marketplace_fee` na API do MP: frete + taxa da plataforma fica com o marketplace, o restante menos a taxa do MP vai para o vendedor. Frontend carrega SDK JS do MP para tokenizar cartão no client-side (PCI compliant).

**Tech Stack:** Deno/Supabase Edge Functions, MercadoPago JS SDK v2 (CDN), React 19 + TypeScript, Supabase RPC `get_decrypted_mp_credentials`, `@tanstack/react-query`

---

## Pré-requisito: variável de ambiente

Antes de começar, adicionar ao `.env` local e às variáveis do Supabase (Dashboard → Settings → Edge Functions):

```
VITE_MP_PUBLIC_KEY=APP_USR-xxxxxxxx-xxxx-xxxx-xxxx-xxxxxxxxxxxx
MP_MARKETPLACE_FEE_RATE=0.10
MP_WEBHOOK_URL=https://<project>.supabase.co/functions/v1/mp-webhook-2-0
```

- `VITE_MP_PUBLIC_KEY`: chave pública da aplicação MP do marketplace (não é secret)
- `MP_MARKETPLACE_FEE_RATE`: taxa da plataforma sobre o produto (default 10%)
- `MP_WEBHOOK_URL`: URL do webhook existente (já configurada no `mp-create-preference`)

---

## Task 1: Edge Function `mp-process-payment`

**Files:**
- Create: `supabase/functions/mp-process-payment/index.ts`

**Contexto:** Esta é a peça central. Recebe dados do pagamento do frontend, busca credenciais do vendedor, calcula o split e chama `POST /v1/payments` no MP. A lógica de split segue: `marketplace_fee = shipping_cost + (MP_MARKETPLACE_FEE_RATE × product_subtotal)`. A taxa do MP (~4,99% cartão / ~0,99% Pix) é descontada automaticamente pelo MP do valor do vendedor.

**Step 1: Criar o arquivo da edge function**

```typescript
// supabase/functions/mp-process-payment/index.ts
import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "npm:@supabase/supabase-js@2";

const MP_PAYMENTS_URL = "https://api.mercadopago.com/v1/payments";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Content-Type": "application/json",
};

interface ProcessPaymentRequest {
  order_id: string;
  payment_type: "credit_card" | "pix" | "boleto";
  // Cartão (obrigatório se payment_type === "credit_card")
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
    if (payment_type === "credit_card" && !token) {
      return jsonResponse({ error: "token obrigatório para cartão" }, 400);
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
      .select("id, seller_id, total_amount, subtotal, shipping_cost, discount_amount, payment_status, coupon_code, platform_subsidy, seller_subsidy")
      .eq("id", order_id)
      .eq("user_id", user.id)  // valida ownership
      .single();

    if (orderError || !order) {
      return jsonResponse({ error: "Pedido não encontrado" }, 404);
    }

    if (order.payment_status !== "PENDING") {
      return jsonResponse({ error: `Pedido já possui pagamento com status: ${order.payment_status}` }, 400);
    }

    // 3. Buscar credenciais do vendedor
    const encKey = Deno.env.get("TOKENS_ENCRYPTION_KEY");
    if (!encKey) return jsonResponse({ error: "Server misconfigured" }, 500);

    const { data: credentials, error: credError } = await supabaseAdmin.rpc(
      "get_decrypted_mp_credentials",
      { p_seller_id: order.seller_id, p_key: encKey }
    );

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
    // marketplace_fee = frete + (taxa_plataforma × subtotal_produto_com_desconto)
    const feeRate = parseFloat(Deno.env.get("MP_MARKETPLACE_FEE_RATE") ?? "0.10");
    const shippingCost = Number(order.shipping_cost) || 0;
    const totalAmount = Number(order.total_amount);
    const discountAmount = Number(order.discount_amount) || 0;
    const platformSubsidy = Number(order.platform_subsidy) || 0;
    const sellerSubsidy = Number(order.seller_subsidy) || 0;

    // subtotal de produtos após descontos (sem frete)
    const productSubtotal = totalAmount - shippingCost;

    // Ajustar marketplace_fee pelos subsídios (mesma lógica do mp-create-preference)
    const subsidyTotal = platformSubsidy + sellerSubsidy;
    const platformFeeOnProducts = productSubtotal * feeRate;
    const platformFeeAdjusted = Math.max(0, platformFeeOnProducts - subsidyTotal);
    const marketplaceFee = parseFloat((shippingCost + platformFeeAdjusted).toFixed(2));

    console.log("Split payment calculado:", {
      total_amount: totalAmount,
      shipping_cost: shippingCost,
      product_subtotal: productSubtotal,
      platform_fee_rate: feeRate,
      platform_fee_on_products: platformFeeOnProducts,
      subsidy_total: subsidyTotal,
      marketplace_fee: marketplaceFee,
    });

    // 5. Montar payload do pagamento
    const idempotencyKey = crypto.randomUUID();
    const notificationUrl = Deno.env.get("MP_WEBHOOK_URL") ?? "";

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const paymentPayload: Record<string, any> = {
      transaction_amount: totalAmount,
      marketplace_fee: marketplaceFee,
      description: `Compra na Modify — Pedido #${order_id.substring(0, 8)}`,
      external_reference: order_id,
      notification_url: notificationUrl,
      payer: {
        email: payer_email,
      },
    };

    if (payment_type === "credit_card") {
      paymentPayload.token = token;
      paymentPayload.payment_method_id = payment_method_id;
      paymentPayload.issuer_id = issuer_id;
      paymentPayload.installments = installments ?? 1;
    } else if (payment_type === "pix") {
      paymentPayload.payment_method_id = "pix";
      paymentPayload.payer.identification = { type: "CPF", number: payer_cpf!.replace(/\D/g, "") };
    } else if (payment_type === "boleto") {
      paymentPayload.payment_method_id = "bolbradesco";
      paymentPayload.payer.first_name = payer_first_name ?? "";
      paymentPayload.payer.last_name = payer_last_name ?? "";
      paymentPayload.payer.identification = { type: "CPF", number: payer_cpf!.replace(/\D/g, "") };
    }

    // 6. Chamar API do MercadoPago
    console.log("Criando pagamento no MP:", {
      payment_type,
      total_amount: totalAmount,
      marketplace_fee: marketplaceFee,
      order_id,
    });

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
      return jsonResponse({ error: errorMsg, details: mpData, mp_status: mpResponse.status }, 422);
    }

    const paymentId = mpData.id!;
    const paymentStatus = mpData.status!;

    // 7. Salvar mp_payment_id e marketplace_fee no pedido
    const { error: updateError } = await supabaseAdmin
      .from("orders")
      .update({
        mp_payment_id: String(paymentId),
        mp_marketplace_fee: marketplaceFee,
        payment_status: paymentStatus === "approved" ? "PAID" : "PENDING",
        status: paymentStatus === "approved" ? "PAYMENT_CONFIRMED" : "PENDING_PAYMENT",
        updated_at: new Date().toISOString(),
      })
      .eq("id", order_id);

    if (updateError) {
      console.error("Erro ao atualizar pedido:", updateError);
      // Não falhar o request — o webhook vai atualizar depois
    }

    // 8. Montar resposta por tipo de pagamento
    const responseData: Record<string, unknown> = {
      success: true,
      payment_id: paymentId,
      status: paymentStatus,
      status_detail: mpData.status_detail,
      order_id,
    };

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
```

**Step 2: Deploy da edge function**

```bash
npx supabase functions deploy mp-process-payment --project-ref <seu-project-ref>
```

Expected: `✓ mp-process-payment deployed`

**Step 3: Verificar no dashboard Supabase**

- Ir em Edge Functions → `mp-process-payment` → deve aparecer na lista

**Step 4: Commit**

```bash
git add supabase/functions/mp-process-payment/
git commit -m "feat: edge function mp-process-payment para checkout transparente"
```

---

## Task 2: Variável de ambiente no frontend + Hook `useTransparentPayment`

**Files:**
- Modify: `.env` (adicionar `VITE_MP_PUBLIC_KEY`)
- Create: `src/hooks/checkout/useTransparentPayment.ts`

**Contexto:** O SDK JS do MercadoPago precisa ser carregado via script tag no browser. Este hook encapsula: (1) carregamento do SDK, (2) inicialização da instância MP com a public key, (3) criação do `CardForm` para tokenizar cartão, (4) chamada à edge function com o resultado.

**Step 1: Adicionar `VITE_MP_PUBLIC_KEY` ao `.env`**

```bash
# .env (adicionar linha)
VITE_MP_PUBLIC_KEY=APP_USR-xxxxxxxx-xxxx-xxxx-xxxx-xxxxxxxxxxxx
```

Substituir pelo valor real da chave pública da aplicação MP do marketplace (Mercado Pago → Seu negócio → Credenciais → Credenciais de produção → Public key).

**Step 2: Criar o hook**

```typescript
// src/hooks/checkout/useTransparentPayment.ts
import { useState, useEffect, useRef, useCallback } from 'react';
import { supabase } from '@lib/supabase';
import { useAuthSupabase } from '@hooks/auth/use-auth-supabase';

// Tipos do SDK MP (não há @types oficial, declaramos o mínimo necessário)
declare global {
  interface Window {
    MercadoPago: new (publicKey: string, options?: { locale: string }) => MPInstance;
  }
}

interface MPCardFormData {
  token: string;
  paymentMethodId: string;
  issuerId: string;
  cardholderEmail: string;
  amount: string;
  installments: string;
  identificationNumber: string;
  identificationType: string;
}

interface MPInstance {
  cardForm: (config: MPCardFormConfig) => MPCardForm;
}

interface MPCardFormConfig {
  amount: string;
  autoMount: boolean;
  form: {
    id: string;
    cardNumber: { id: string; placeholder?: string };
    expirationDate: { id: string; placeholder?: string };
    securityCode: { id: string; placeholder?: string };
    cardholderName: { id: string; placeholder?: string };
    issuer: { id: string };
    installments: { id: string };
    identificationType: { id: string };
    identificationNumber: { id: string; placeholder?: string };
    cardholderEmail: { id: string };
  };
  callbacks: {
    onFormMounted: (error?: unknown) => void;
    onSubmit: (event: Event) => void;
    onFetching?: (resource: string) => (() => void) | void;
    onError?: (errors: unknown[]) => void;
  };
}

interface MPCardForm {
  getCardFormData: () => MPCardFormData;
  unmount: () => void;
  mount: () => void;
}

export interface TransparentPaymentResult {
  payment_id: number;
  status: string;
  status_detail?: string;
  order_id: string;
  qr_code?: string;
  qr_code_base64?: string;
  ticket_url?: string;
  barcode?: string;
}

export interface UseTransparentPaymentReturn {
  isSdkLoaded: boolean;
  cardFormRef: React.MutableRefObject<MPCardForm | null>;
  initCardForm: (amount: number) => void;
  destroyCardForm: () => void;
  processCardPayment: (params: {
    orderId: string;
    payerEmail: string;
  }) => Promise<TransparentPaymentResult>;
  processPixPayment: (params: {
    orderId: string;
    payerEmail: string;
    payerCpf: string;
  }) => Promise<TransparentPaymentResult>;
  processBoletoPayment: (params: {
    orderId: string;
    payerEmail: string;
    payerCpf: string;
    payerFirstName: string;
    payerLastName: string;
  }) => Promise<TransparentPaymentResult>;
  pendingCardData: MPCardFormData | null;
  isProcessing: boolean;
  error: string | null;
}

const MP_SDK_URL = 'https://sdk.mercadopago.com/js/v2';
const MP_PUBLIC_KEY = import.meta.env.VITE_MP_PUBLIC_KEY as string;

export const useTransparentPayment = (): UseTransparentPaymentReturn => {
  const { user } = useAuthSupabase();
  const [isSdkLoaded, setIsSdkLoaded] = useState(false);
  const [isProcessing, setIsProcessing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pendingCardData, setPendingCardData] = useState<MPCardFormData | null>(null);
  const mpInstanceRef = useRef<MPInstance | null>(null);
  const cardFormRef = useRef<MPCardForm | null>(null);

  // Carregar SDK MP via script tag (uma vez por mount)
  useEffect(() => {
    if (window.MercadoPago) {
      mpInstanceRef.current = new window.MercadoPago(MP_PUBLIC_KEY, { locale: 'pt-BR' });
      setIsSdkLoaded(true);
      return;
    }

    const script = document.createElement('script');
    script.src = MP_SDK_URL;
    script.async = true;
    script.onload = () => {
      mpInstanceRef.current = new window.MercadoPago(MP_PUBLIC_KEY, { locale: 'pt-BR' });
      setIsSdkLoaded(true);
    };
    script.onerror = () => {
      setError('Falha ao carregar SDK de pagamento. Verifique sua conexão.');
    };
    document.body.appendChild(script);

    return () => {
      // Não remove o script (pode ser reutilizado em re-renders)
    };
  }, []);

  // Inicializar CardForm para tokenização
  const initCardForm = useCallback((amount: number) => {
    if (!mpInstanceRef.current) return;

    // Destruir form anterior se existir
    if (cardFormRef.current) {
      cardFormRef.current.unmount();
      cardFormRef.current = null;
    }

    cardFormRef.current = mpInstanceRef.current.cardForm({
      amount: String(amount.toFixed(2)),
      autoMount: true,
      form: {
        id: 'mp-card-form',
        cardNumber: { id: 'mp-card-number', placeholder: '1234 5678 9012 3456' },
        expirationDate: { id: 'mp-expiration-date', placeholder: 'MM/AA' },
        securityCode: { id: 'mp-security-code', placeholder: '123' },
        cardholderName: { id: 'mp-cardholder-name', placeholder: 'Nome no cartão' },
        issuer: { id: 'mp-issuer' },
        installments: { id: 'mp-installments' },
        identificationType: { id: 'mp-identification-type' },
        identificationNumber: { id: 'mp-identification-number', placeholder: 'CPF' },
        cardholderEmail: { id: 'mp-cardholder-email' },
      },
      callbacks: {
        onFormMounted: (mountError) => {
          if (mountError) console.warn('MP CardForm mount error:', mountError);
        },
        onSubmit: (event) => {
          event.preventDefault();
          const data = cardFormRef.current?.getCardFormData();
          if (data) {
            setPendingCardData(data);
          }
        },
        onError: (errors) => {
          console.error('MP CardForm errors:', errors);
        },
      },
    });
  }, []);

  const destroyCardForm = useCallback(() => {
    if (cardFormRef.current) {
      cardFormRef.current.unmount();
      cardFormRef.current = null;
    }
    setPendingCardData(null);
  }, []);

  // Chamada genérica à edge function
  const invokeEdgeFunction = useCallback(async (payload: Record<string, unknown>): Promise<TransparentPaymentResult> => {
    if (!user) throw new Error('Usuário não autenticado');

    const { data, error: fnError } = await supabase.functions.invoke('mp-process-payment', {
      body: payload,
    });

    if (fnError) {
      let detail = fnError.message;
      try {
        const ctx = (fnError as { context?: Response }).context;
        if (ctx) {
          const body = await ctx.json() as { error?: string };
          if (body?.error) detail = body.error;
        }
      } catch { /* ignora */ }
      throw new Error(detail);
    }

    if (!data?.success) {
      throw new Error(data?.error ?? 'Resposta inválida do servidor');
    }

    return data as TransparentPaymentResult;
  }, [user]);

  const processCardPayment = useCallback(async ({ orderId, payerEmail }: {
    orderId: string;
    payerEmail: string;
  }): Promise<TransparentPaymentResult> => {
    if (!pendingCardData) throw new Error('Dados do cartão não disponíveis. Submeta o formulário primeiro.');
    setIsProcessing(true);
    setError(null);
    try {
      return await invokeEdgeFunction({
        order_id: orderId,
        payment_type: 'credit_card',
        token: pendingCardData.token,
        payment_method_id: pendingCardData.paymentMethodId,
        issuer_id: pendingCardData.issuerId,
        installments: parseInt(pendingCardData.installments) || 1,
        payer_email: payerEmail || pendingCardData.cardholderEmail,
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Erro ao processar cartão';
      setError(msg);
      throw err;
    } finally {
      setIsProcessing(false);
    }
  }, [pendingCardData, invokeEdgeFunction]);

  const processPixPayment = useCallback(async ({ orderId, payerEmail, payerCpf }: {
    orderId: string;
    payerEmail: string;
    payerCpf: string;
  }): Promise<TransparentPaymentResult> => {
    setIsProcessing(true);
    setError(null);
    try {
      return await invokeEdgeFunction({
        order_id: orderId,
        payment_type: 'pix',
        payer_email: payerEmail,
        payer_cpf: payerCpf,
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Erro ao gerar Pix';
      setError(msg);
      throw err;
    } finally {
      setIsProcessing(false);
    }
  }, [invokeEdgeFunction]);

  const processBoletoPayment = useCallback(async ({ orderId, payerEmail, payerCpf, payerFirstName, payerLastName }: {
    orderId: string;
    payerEmail: string;
    payerCpf: string;
    payerFirstName: string;
    payerLastName: string;
  }): Promise<TransparentPaymentResult> => {
    setIsProcessing(true);
    setError(null);
    try {
      return await invokeEdgeFunction({
        order_id: orderId,
        payment_type: 'boleto',
        payer_email: payerEmail,
        payer_cpf: payerCpf,
        payer_first_name: payerFirstName,
        payer_last_name: payerLastName,
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Erro ao gerar boleto';
      setError(msg);
      throw err;
    } finally {
      setIsProcessing(false);
    }
  }, [invokeEdgeFunction]);

  return {
    isSdkLoaded,
    cardFormRef,
    initCardForm,
    destroyCardForm,
    processCardPayment,
    processPixPayment,
    processBoletoPayment,
    pendingCardData,
    isProcessing,
    error,
  };
};
```

**Step 3: Commit**

```bash
git add src/hooks/checkout/useTransparentPayment.ts .env
git commit -m "feat: hook useTransparentPayment para checkout transparente MP"
```

---

## Task 3: Componente `CheckoutPaymentStepV2` — Formulário Transparente

**Files:**
- Create: `src/components/checkout/CheckoutPaymentStepV2.tsx`
- Create: `src/components/checkout/CheckoutPaymentStepV2.css`

**Contexto:** Substitui o `CheckoutPaymentStep` (que redireciona para o MP). Este componente exibe o formulário inline com tabs: Cartão de Crédito / Pix / Boleto. Após o pagamento, exibe o resultado na própria página (sem redirecionamento para approved; para Pix/Boleto mostra QR code/código; para rejected mostra erro com retry).

**Step 1: Criar o componente**

```tsx
// src/components/checkout/CheckoutPaymentStepV2.tsx
import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useCart } from '@contexts/CartContext';
import { useCheckoutContext } from '@contexts/CheckoutContext';
import { useCheckout } from '@hooks/checkout';
import { useCreateOrder } from '@hooks/checkout/useCreateOrder';
import { useTransparentPayment, type TransparentPaymentResult } from '@hooks/checkout/useTransparentPayment';
import { useCanTrackMetaPixel } from '@hooks/analytics/use-can-track-meta-pixel';
import { useAuthSupabase } from '@hooks/auth/use-auth-supabase';
import { trackMetaPixelEvent } from '@utils/meta-pixel';
import { formatCurrency } from '@utils/formatters';
import './CheckoutPaymentStepV2.css';

type PaymentTab = 'credit_card' | 'pix' | 'boleto';

interface PaymentResult {
  type: 'success' | 'pending_pix' | 'pending_boleto' | 'rejected';
  data: TransparentPaymentResult;
}

export const CheckoutPaymentStepV2: React.FC = () => {
  const { checkoutItems: cartItems, checkoutTotalPrice: totalPrice, removeFromCart, setCheckoutScope } = useCart();
  const { state } = useCheckoutContext();
  const { previousStep } = useCheckout();
  const { user } = useAuthSupabase();
  const canTrackMetaPixel = useCanTrackMetaPixel();
  const navigate = useNavigate();
  const { createOrder, isLoading: isCreatingOrder, error: orderError } = useCreateOrder();
  const {
    isSdkLoaded,
    cardFormRef,
    initCardForm,
    destroyCardForm,
    processCardPayment,
    processPixPayment,
    processBoletoPayment,
    pendingCardData,
    isProcessing,
    error: paymentError,
  } = useTransparentPayment();

  const [activeTab, setActiveTab] = useState<PaymentTab>('credit_card');
  const [customerNotes, setCustomerNotes] = useState('');
  const [paymentResult, setPaymentResult] = useState<PaymentResult | null>(null);
  const [formError, setFormError] = useState<string | null>(null);

  // Dados do pagador para Pix/Boleto
  const [payerCpf, setPayerCpf] = useState('');
  const [payerFirstName, setPayerFirstName] = useState('');
  const [payerLastName, setPayerLastName] = useState('');

  // Controle: pedido criado antes de processar pagamento
  const [createdOrderId, setCreatedOrderId] = useState<string | null>(null);
  const [isPreparingOrder, setIsPreparingOrder] = useState(false);

  const subtotal = totalPrice;
  const total = subtotal + state.shippingCost - state.discountAmount;

  // Inicializar CardForm quando SDK estiver pronto e tab for cartão
  useEffect(() => {
    if (isSdkLoaded && activeTab === 'credit_card') {
      // Aguardar DOM renderizar os inputs
      const timer = setTimeout(() => initCardForm(total), 100);
      return () => clearTimeout(timer);
    }
    if (activeTab !== 'credit_card') {
      destroyCardForm();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isSdkLoaded, activeTab, total]);

  // Cleanup ao desmontar
  useEffect(() => {
    return () => destroyCardForm();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleTabChange = (tab: PaymentTab) => {
    setActiveTab(tab);
    setFormError(null);
  };

  // Passo 1: criar pedido (compartilhado entre todos os métodos)
  const prepareOrder = async (): Promise<string> => {
    if (createdOrderId) return createdOrderId; // evitar duplicata

    setIsPreparingOrder(true);
    try {
      const order = await createOrder({
        cartItems,
        subtotal: totalPrice,
        shippingAddressId: state.selectedAddressId!,
        shippingCost: state.shippingCost,
        shippingOptionId: state.selectedShippingId!,
        couponCode: state.couponCode,
        discountAmount: state.discountAmount,
        customerNotes,
      });
      setCreatedOrderId(order.id);
      return order.id;
    } finally {
      setIsPreparingOrder(false);
    }
  };

  const handleSuccess = (result: TransparentPaymentResult) => {
    const total = subtotal + state.shippingCost - state.discountAmount;
    trackMetaPixelEvent(canTrackMetaPixel, 'Purchase', {
      order_id: result.order_id,
      value: total,
      currency: 'BRL',
      content_ids: cartItems.map(i => i.productId),
      num_items: cartItems.reduce((s, i) => s + i.quantity, 0),
    });
    // Limpar carrinho
    cartItems.forEach(item => removeFromCart(item.id));
    setCheckoutScope(null);
  };

  // Handler: cartão de crédito
  const handleCardPayment = async () => {
    if (!user?.email) return;
    setFormError(null);

    if (!pendingCardData) {
      // Acionar submit do CardForm para obter o token
      const form = document.getElementById('mp-card-form') as HTMLFormElement;
      if (form) {
        form.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
        // pendingCardData será preenchido via callback onSubmit
        // Aguardar o callback (500ms) e re-chamar
        await new Promise(r => setTimeout(r, 600));
        if (!cardFormRef.current?.getCardFormData()?.token) {
          setFormError('Verifique os dados do cartão.');
          return;
        }
      }
      return; // re-render com pendingCardData irá acionar novo clique
    }

    try {
      const orderId = await prepareOrder();
      const result = await processCardPayment({ orderId, payerEmail: user.email });

      if (result.status === 'approved') {
        handleSuccess(result);
        setPaymentResult({ type: 'success', data: result });
      } else if (result.status === 'rejected') {
        setPaymentResult({ type: 'rejected', data: result });
      } else {
        setPaymentResult({ type: 'pending_boleto', data: result });
      }
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Erro ao processar pagamento');
    }
  };

  // Handler: Pix
  const handlePixPayment = async () => {
    if (!user?.email) return;
    if (!payerCpf || payerCpf.replace(/\D/g, '').length !== 11) {
      setFormError('CPF inválido. Digite os 11 dígitos.');
      return;
    }
    setFormError(null);
    try {
      const orderId = await prepareOrder();
      const result = await processPixPayment({ orderId, payerEmail: user.email, payerCpf });
      setPaymentResult({ type: 'pending_pix', data: result });
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Erro ao gerar Pix');
    }
  };

  // Handler: Boleto
  const handleBoletoPayment = async () => {
    if (!user?.email) return;
    if (!payerCpf || payerCpf.replace(/\D/g, '').length !== 11) {
      setFormError('CPF inválido.');
      return;
    }
    if (!payerFirstName || !payerLastName) {
      setFormError('Nome e sobrenome são obrigatórios para boleto.');
      return;
    }
    setFormError(null);
    try {
      const orderId = await prepareOrder();
      const result = await processBoletoPayment({
        orderId,
        payerEmail: user.email,
        payerCpf,
        payerFirstName,
        payerLastName,
      });
      setPaymentResult({ type: 'pending_boleto', data: result });
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Erro ao gerar boleto');
    }
  };

  const isLoading = isCreatingOrder || isProcessing || isPreparingOrder;
  const canPay = !!state.selectedAddressId && !!state.selectedShippingId;

  // ── Tela de resultado ──────────────────────────────────────────────────────
  if (paymentResult) {
    return (
      <div className="ct-result">
        {paymentResult.type === 'success' && (
          <div className="ct-result__success">
            <span className="ct-result__icon">✅</span>
            <h2>Pedido Confirmado!</h2>
            <p>Seu pagamento foi aprovado. Em breve você receberá a confirmação por e-mail.</p>
            <button className="btn-primary" onClick={() => navigate(`/user/orders/${paymentResult.data.order_id}`)}>
              Ver Detalhes do Pedido
            </button>
          </div>
        )}

        {paymentResult.type === 'pending_pix' && (
          <div className="ct-result__pix">
            <span className="ct-result__icon">📱</span>
            <h2>Pague com Pix</h2>
            <p>Escaneie o QR Code ou copie o código abaixo. O pedido será confirmado automaticamente após o pagamento.</p>
            {paymentResult.data.qr_code_base64 && (
              <img
                src={`data:image/png;base64,${paymentResult.data.qr_code_base64}`}
                alt="QR Code Pix"
                className="ct-result__qr"
              />
            )}
            {paymentResult.data.qr_code && (
              <div className="ct-result__copy-box">
                <code className="ct-result__code">{paymentResult.data.qr_code}</code>
                <button
                  className="btn-secondary"
                  onClick={() => navigator.clipboard.writeText(paymentResult.data.qr_code!)}
                >
                  Copiar código Pix
                </button>
              </div>
            )}
            <p className="ct-result__hint">⏰ O Pix expira em 30 minutos.</p>
            <button className="btn-text" onClick={() => navigate('/user/orders')}>
              Meus Pedidos
            </button>
          </div>
        )}

        {paymentResult.type === 'pending_boleto' && (
          <div className="ct-result__boleto">
            <span className="ct-result__icon">📄</span>
            <h2>Boleto Gerado</h2>
            <p>Seu boleto está pronto. O prazo de vencimento é de 3 dias úteis.</p>
            {paymentResult.data.ticket_url && (
              <a href={paymentResult.data.ticket_url} target="_blank" rel="noopener noreferrer" className="btn-primary">
                Abrir Boleto
              </a>
            )}
            {paymentResult.data.barcode && (
              <div className="ct-result__copy-box">
                <code className="ct-result__code">{paymentResult.data.barcode}</code>
                <button
                  className="btn-secondary"
                  onClick={() => navigator.clipboard.writeText(paymentResult.data.barcode!)}
                >
                  Copiar código de barras
                </button>
              </div>
            )}
            <button className="btn-text" onClick={() => navigate('/user/orders')}>
              Meus Pedidos
            </button>
          </div>
        )}

        {paymentResult.type === 'rejected' && (
          <div className="ct-result__rejected">
            <span className="ct-result__icon">❌</span>
            <h2>Pagamento Recusado</h2>
            <p>
              {paymentResult.data.status_detail === 'cc_rejected_insufficient_amount'
                ? 'Saldo insuficiente no cartão.'
                : paymentResult.data.status_detail === 'cc_rejected_bad_filled_card_number'
                ? 'Número do cartão inválido.'
                : 'Seu pagamento foi recusado. Verifique os dados ou tente outro cartão.'}
            </p>
            <button className="btn-primary" onClick={() => { setPaymentResult(null); setCreatedOrderId(null); }}>
              Tentar Novamente
            </button>
          </div>
        )}
      </div>
    );
  }

  // ── Formulário principal ──────────────────────────────────────────────────
  return (
    <div className="ct-payment">
      <div className="ct-payment__header">
        <h2>Pagamento</h2>
        <p>Total: <strong>{formatCurrency(total)}</strong></p>
      </div>

      {/* Erros */}
      {(orderError || paymentError || formError) && (
        <div className="ct-payment__error">
          ❌ {orderError?.message || paymentError || formError}
        </div>
      )}

      {/* Tabs de método de pagamento */}
      <div className="ct-payment__tabs">
        {(['credit_card', 'pix', 'boleto'] as PaymentTab[]).map(tab => (
          <button
            key={tab}
            className={`ct-payment__tab ${activeTab === tab ? 'ct-payment__tab--active' : ''}`}
            onClick={() => handleTabChange(tab)}
            disabled={isLoading}
          >
            {tab === 'credit_card' ? '💳 Cartão' : tab === 'pix' ? '📱 Pix' : '📄 Boleto'}
          </button>
        ))}
      </div>

      {/* ── Cartão ── */}
      {activeTab === 'credit_card' && (
        <div className="ct-payment__card-form">
          {!isSdkLoaded && <p className="ct-payment__loading">Carregando formulário seguro...</p>}
          <form id="mp-card-form" style={{ display: isSdkLoaded ? 'block' : 'none' }}>
            <div className="ct-form-group">
              <label htmlFor="mp-card-number">Número do cartão</label>
              <div id="mp-card-number" className="ct-mp-input" />
            </div>
            <div className="ct-form-row">
              <div className="ct-form-group">
                <label htmlFor="mp-expiration-date">Validade</label>
                <div id="mp-expiration-date" className="ct-mp-input" />
              </div>
              <div className="ct-form-group">
                <label htmlFor="mp-security-code">CVV</label>
                <div id="mp-security-code" className="ct-mp-input" />
              </div>
            </div>
            <div className="ct-form-group">
              <label htmlFor="mp-cardholder-name">Nome no cartão</label>
              <div id="mp-cardholder-name" className="ct-mp-input" />
            </div>
            <div className="ct-form-group">
              <label htmlFor="mp-identification-number">CPF do titular</label>
              <div id="mp-identification-number" className="ct-mp-input" />
            </div>
            <div className="ct-form-group" style={{ display: 'none' }}>
              <div id="mp-issuer" />
              <div id="mp-installments" />
              <div id="mp-identification-type" />
              <div id="mp-cardholder-email" />
            </div>
          </form>
          <p className="ct-payment__security">🔒 Dados criptografados pelo Mercado Pago (PCI DSS)</p>
        </div>
      )}

      {/* ── Pix ── */}
      {activeTab === 'pix' && (
        <div className="ct-payment__pix-form">
          <p className="ct-payment__pix-info">
            Após confirmar, você receberá um QR Code para pagar com Pix. A confirmação é automática.
          </p>
          <div className="ct-form-group">
            <label htmlFor="ct-payer-cpf-pix">CPF</label>
            <input
              id="ct-payer-cpf-pix"
              className="ct-input"
              type="text"
              placeholder="000.000.000-00"
              value={payerCpf}
              onChange={e => setPayerCpf(e.target.value)}
              maxLength={14}
            />
          </div>
        </div>
      )}

      {/* ── Boleto ── */}
      {activeTab === 'boleto' && (
        <div className="ct-payment__boleto-form">
          <p className="ct-payment__boleto-info">
            Boleto com vencimento em 3 dias úteis. A confirmação pode levar até 2 dias úteis após o pagamento.
          </p>
          <div className="ct-form-row">
            <div className="ct-form-group">
              <label htmlFor="ct-first-name">Nome</label>
              <input
                id="ct-first-name"
                className="ct-input"
                type="text"
                placeholder="Nome"
                value={payerFirstName}
                onChange={e => setPayerFirstName(e.target.value)}
              />
            </div>
            <div className="ct-form-group">
              <label htmlFor="ct-last-name">Sobrenome</label>
              <input
                id="ct-last-name"
                className="ct-input"
                type="text"
                placeholder="Sobrenome"
                value={payerLastName}
                onChange={e => setPayerLastName(e.target.value)}
              />
            </div>
          </div>
          <div className="ct-form-group">
            <label htmlFor="ct-payer-cpf-boleto">CPF</label>
            <input
              id="ct-payer-cpf-boleto"
              className="ct-input"
              type="text"
              placeholder="000.000.000-00"
              value={payerCpf}
              onChange={e => setPayerCpf(e.target.value)}
              maxLength={14}
            />
          </div>
        </div>
      )}

      {/* Observações */}
      <div className="ct-payment__notes">
        <label htmlFor="ct-customer-notes">Observações (opcional)</label>
        <textarea
          id="ct-customer-notes"
          className="ct-textarea"
          value={customerNotes}
          onChange={e => setCustomerNotes(e.target.value)}
          placeholder="Instruções especiais para o pedido..."
          rows={3}
          maxLength={500}
        />
      </div>

      {/* Navegação */}
      <div className="ct-payment__navigation">
        <button className="btn-secondary" onClick={previousStep} disabled={isLoading}>
          Voltar
        </button>
        <button
          className="btn-primary btn-payment"
          disabled={isLoading || !canPay}
          onClick={
            activeTab === 'credit_card' ? handleCardPayment
            : activeTab === 'pix' ? handlePixPayment
            : handleBoletoPayment
          }
        >
          {isLoading ? (
            <><span className="spinner" /> Processando...</>
          ) : (
            <>{activeTab === 'credit_card' ? 'Pagar com Cartão' : activeTab === 'pix' ? 'Gerar Pix' : 'Gerar Boleto'} · {formatCurrency(total)}</>
          )}
        </button>
      </div>
    </div>
  );
};
```

**Step 2: Criar o CSS**

```css
/* src/components/checkout/CheckoutPaymentStepV2.css */

/* ── Container principal ── */
.ct-payment {
  display: flex;
  flex-direction: column;
  gap: 1.5rem;
}

.ct-payment__header h2 {
  font-size: 1.25rem;
  font-weight: 600;
  color: #2d3748;
  margin: 0 0 0.25rem;
}

.ct-payment__error {
  background: #fff5f5;
  border: 1px solid #fc8181;
  border-radius: 8px;
  padding: 0.75rem 1rem;
  color: #c53030;
  font-size: 0.875rem;
}

/* ── Tabs ── */
.ct-payment__tabs {
  display: flex;
  gap: 0.5rem;
  border-bottom: 2px solid #e2e8f0;
  padding-bottom: 0;
}

.ct-payment__tab {
  background: none;
  border: none;
  border-bottom: 2px solid transparent;
  margin-bottom: -2px;
  padding: 0.625rem 1rem;
  font-size: 0.9rem;
  font-weight: 500;
  color: #718096;
  cursor: pointer;
  transition: color 0.2s, border-color 0.2s;
  border-radius: 4px 4px 0 0;
}

.ct-payment__tab--active {
  color: #e6a57e;
  border-bottom-color: #e6a57e;
}

.ct-payment__tab:disabled {
  opacity: 0.5;
  cursor: not-allowed;
}

/* ── Formulário de cartão ── */
.ct-payment__card-form {
  display: flex;
  flex-direction: column;
  gap: 1rem;
}

.ct-payment__loading {
  color: #718096;
  font-size: 0.875rem;
  text-align: center;
  padding: 1rem;
}

.ct-form-group {
  display: flex;
  flex-direction: column;
  gap: 0.375rem;
}

.ct-form-group label {
  font-size: 0.8125rem;
  font-weight: 500;
  color: #4a5568;
}

.ct-form-row {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 1rem;
}

/* Container dos inputs do SDK MP */
.ct-mp-input {
  border: 1px solid #e2e8f0;
  border-radius: 8px;
  padding: 0.625rem 0.875rem;
  min-height: 42px;
  background: #fff;
  transition: border-color 0.2s;
}

.ct-mp-input:focus-within {
  border-color: #e6a57e;
  box-shadow: 0 0 0 3px rgba(230, 165, 126, 0.15);
  outline: none;
}

/* Inputs nativos (Pix/Boleto) */
.ct-input {
  border: 1px solid #e2e8f0;
  border-radius: 8px;
  padding: 0.625rem 0.875rem;
  font-size: 0.9375rem;
  color: #2d3748;
  background: #fff;
  transition: border-color 0.2s;
  width: 100%;
  box-sizing: border-box;
}

.ct-input:focus {
  border-color: #e6a57e;
  box-shadow: 0 0 0 3px rgba(230, 165, 126, 0.15);
  outline: none;
}

.ct-payment__security {
  font-size: 0.75rem;
  color: #718096;
  text-align: center;
}

/* ── Pix / Boleto info ── */
.ct-payment__pix-info,
.ct-payment__boleto-info {
  font-size: 0.875rem;
  color: #4a5568;
  background: #f7fafc;
  border-radius: 8px;
  padding: 0.75rem 1rem;
}

.ct-payment__pix-form,
.ct-payment__boleto-form {
  display: flex;
  flex-direction: column;
  gap: 1rem;
}

/* ── Textarea observações ── */
.ct-textarea {
  border: 1px solid #e2e8f0;
  border-radius: 8px;
  padding: 0.625rem 0.875rem;
  font-size: 0.875rem;
  resize: vertical;
  width: 100%;
  box-sizing: border-box;
  font-family: inherit;
  color: #2d3748;
}

.ct-textarea:focus {
  border-color: #e6a57e;
  outline: none;
  box-shadow: 0 0 0 3px rgba(230, 165, 126, 0.15);
}

/* ── Navegação ── */
.ct-payment__navigation {
  display: flex;
  gap: 1rem;
  justify-content: space-between;
  align-items: center;
  padding-top: 0.5rem;
}

.btn-payment {
  flex: 1;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 0.5rem;
}

.spinner {
  display: inline-block;
  width: 16px;
  height: 16px;
  border: 2px solid rgba(255,255,255,0.4);
  border-top-color: #fff;
  border-radius: 50%;
  animation: ct-spin 0.7s linear infinite;
}

@keyframes ct-spin {
  to { transform: rotate(360deg); }
}

/* ── Telas de resultado ── */
.ct-result {
  display: flex;
  justify-content: center;
  padding: 2rem 0;
}

.ct-result__success,
.ct-result__pix,
.ct-result__boleto,
.ct-result__rejected {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 1rem;
  text-align: center;
  max-width: 420px;
  width: 100%;
}

.ct-result__icon {
  font-size: 3rem;
}

.ct-result__success h2 { color: #2f855a; }
.ct-result__pix h2 { color: #2b6cb0; }
.ct-result__boleto h2 { color: #2b6cb0; }
.ct-result__rejected h2 { color: #c53030; }

.ct-result__qr {
  width: 200px;
  height: 200px;
  border: 1px solid #e2e8f0;
  border-radius: 8px;
}

.ct-result__copy-box {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 0.5rem;
  width: 100%;
}

.ct-result__code {
  font-size: 0.75rem;
  word-break: break-all;
  background: #f7fafc;
  border: 1px solid #e2e8f0;
  border-radius: 6px;
  padding: 0.5rem 0.75rem;
  width: 100%;
  box-sizing: border-box;
  text-align: left;
}

.ct-result__hint {
  font-size: 0.8125rem;
  color: #718096;
}

@media (max-width: 480px) {
  .ct-form-row {
    grid-template-columns: 1fr;
  }
  .ct-payment__navigation {
    flex-direction: column-reverse;
  }
  .btn-payment {
    width: 100%;
  }
}
```

**Step 3: Commit**

```bash
git add src/components/checkout/CheckoutPaymentStepV2.tsx src/components/checkout/CheckoutPaymentStepV2.css
git commit -m "feat: componente CheckoutPaymentStepV2 para checkout transparente"
```

---

## Task 4: Página `CheckoutPageV2` + Rota `/checkout-v2`

**Files:**
- Create: `src/pages/checkout/CheckoutPageV2.tsx`
- Modify: `src/app/routes/user.routes.tsx` (adicionar 2 linhas: import + rota)

**Contexto:** Wrapper mínimo que replica o `CheckoutPage` mas troca `CheckoutPaymentStep` por `CheckoutPaymentStepV2`. A rota `/checkout-v2` é protegida por `AuthProtectedRoute` (igual ao `/checkout` atual). Quando o transparente for aprovado, basta trocar a referência em `user.routes.tsx`.

**Step 1: Criar `CheckoutPageV2.tsx`**

```tsx
// src/pages/checkout/CheckoutPageV2.tsx
// Checkout Transparente — paralelo ao CheckoutPage (Checkout Pro)
// Substituir CheckoutPage por CheckoutPageV2 nas routes quando aprovado.
import React, { useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { useAuth } from '@hooks/auth';
import { useCart } from '@contexts/CartContext';
import { CheckoutProvider } from '@contexts/CheckoutContext';
import { useCheckout } from '@hooks/checkout';
import { usePageSEO } from '@hooks/seo';
import { PageHelmet } from '@components/seo';
import { useAnalyticsUnified } from '@hooks/analytics/use-analytics-unified';
import { supabase } from '@lib/supabase';
import { CheckoutStepIndicator, CheckoutReviewStep, CheckoutOrderSummary } from '@components/checkout';
import { CheckoutPaymentStepV2 } from '@components/checkout/CheckoutPaymentStepV2';
import { AlertModal } from '@components/common/AlertModal';
import { ROUTES } from '@constants/routes';
import './CheckoutPage.css'; // reutiliza estilos do checkout pro

function getSellerGroupsCount(cartItems: { sellerName: string }[]): number {
  const names = new Set(cartItems.map((i) => i.sellerName || 'Loja'));
  return names.size;
}

const CheckoutPageV2Content: React.FC = () => {
  const { user, loading: authLoading } = useAuth();
  const {
    cartItems,
    checkoutItems,
    checkoutTotalPrice: totalPrice,
    checkoutTotalItems: totalItems,
    setCheckoutScope,
  } = useCart();
  const navigate = useNavigate();
  const { currentStep, totalSteps, nextStep } = useCheckout();
  const { trackEvent } = useAnalyticsUnified();
  const hasTrackedStart = useRef(false);

  const { data: isSeller = false } = useQuery({
    queryKey: ['is-seller-account', user?.id],
    queryFn: async () => {
      if (!user) return false;
      const { data } = await supabase
        .from('seller_profiles')
        .select('id')
        .eq('user_id', user.id)
        .maybeSingle();
      return !!data;
    },
    staleTime: Infinity,
    enabled: !!user,
  });

  const seoData = usePageSEO({
    title: 'Finalizar Compra',
    description: 'Finalize sua compra no Modify.',
    noIndex: true,
  });

  useEffect(() => {
    if (!authLoading && !user) {
      navigate(ROUTES.USER_LOGIN, { state: { from: '/checkout-v2' }, replace: true });
    }
  }, [user, authLoading, navigate]);

  useEffect(() => {
    if (authLoading) return;
    if (cartItems.length === 0) {
      navigate(ROUTES.HOME, { replace: true });
      return;
    }
    const sellerCount = getSellerGroupsCount(cartItems);
    if (sellerCount > 1 && checkoutItems.length === cartItems.length) {
      navigate(ROUTES.HOME, { replace: true });
    }
  }, [authLoading, cartItems, checkoutItems.length, navigate]);

  useEffect(() => {
    if (!authLoading && user && checkoutItems.length > 0 && !hasTrackedStart.current) {
      const track = async () => {
        try {
          let sellerId: string | null = null;
          const firstItem = checkoutItems[0];
          const { data: product } = await supabase
            .from('products')
            .select('seller_id')
            .eq('id', firstItem.productId)
            .single();
          if (product?.seller_id) {
            const { data: sp } = await supabase
              .from('seller_profiles')
              .select('user_id')
              .eq('id', product.seller_id)
              .single();
            sellerId = sp?.user_id ?? null;
          }
          trackEvent({ event_type: 'checkout_start', seller_id: sellerId || undefined,
            event_data: { cart_value: totalPrice, items_count: totalItems } });
          hasTrackedStart.current = true;
        } catch { /* ignora */ }
      };
      track();
    }
  }, [authLoading, user, checkoutItems, totalPrice, totalItems, trackEvent]);

  if (authLoading) return <div className="checkout-loading"><p>Carregando...</p></div>;
  if (!user) return null;

  if (isSeller) {
    return (
      <AlertModal
        isOpen={true} type="warning"
        title="Conta de vendedor"
        message="Vendedores não podem realizar compras na Modify."
        onClose={() => navigate(ROUTES.HOME, { replace: true })}
        buttonText="Voltar"
        onAction={() => navigate(ROUTES.HOME, { replace: true })}
        secondaryButtonText="Criar conta de comprador"
        onSecondaryAction={() => navigate(ROUTES.USER_SIGNUP)}
      />
    );
  }

  if (checkoutItems.length === 0) return null;

  return (
    <div className="checkout-page">
      <PageHelmet seoData={seoData} />
      <div className="checkout-container">
        <div className="checkout-header">
          <button className="btn-cancel-checkout" onClick={() => { setCheckoutScope(null); navigate(ROUTES.HOME); }}>
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <line x1="18" y1="6" x2="6" y2="18" /><line x1="6" y1="6" x2="18" y2="18" />
            </svg>
            Cancelar
          </button>
          <h1 className="checkout-title">Finalizar Compra</h1>
        </div>

        <CheckoutStepIndicator currentStep={currentStep} totalSteps={totalSteps} />

        <div className="checkout-content">
          <div className="checkout-main">
            {currentStep === 1 && <CheckoutReviewStep onContinue={nextStep} />}
            {currentStep === 2 && <CheckoutPaymentStepV2 />}
          </div>
          <div className="checkout-sidebar">
            <CheckoutOrderSummary />
          </div>
        </div>
      </div>
    </div>
  );
};

export const CheckoutPageV2: React.FC = () => (
  <CheckoutProvider>
    <CheckoutPageV2Content />
  </CheckoutProvider>
);
```

**Step 2: Adicionar rota em `user.routes.tsx`**

Adicionar **após** o import de `CheckoutPage` (linha 16):

```typescript
import { CheckoutPageV2 } from '@pages/checkout/CheckoutPageV2'
```

Adicionar **após** a rota `/checkout` existente (após linha 154):

```tsx
<Route
  path="/checkout-v2"
  element={
    <AuthProtectedRoute>
      <CheckoutPageV2 />
    </AuthProtectedRoute>
  }
/>
```

Fazer o mesmo no objeto `userRoutes` (o segundo bloco de export, após linha 290).

**Step 3: Verificar build sem erros**

```bash
npm run build
```

Expected: sem erros de TypeScript. Se houver erros de tipo, corrigi-los antes de continuar.

**Step 4: Commit**

```bash
git add src/pages/checkout/CheckoutPageV2.tsx src/app/routes/user.routes.tsx
git commit -m "feat: página CheckoutPageV2 e rota /checkout-v2 para teste do checkout transparente"
```

---

## Task 5: Testes manuais (checklist)

**Ambiente:** `npm run dev` → acessar `http://localhost:8080/checkout-v2`

> **Pré-condição:** ter um produto no carrinho de uma loja com vendedor conectado ao MP.

**Checklist de testes:**

### Cartão de crédito
- [ ] SDK MP carrega (inputs aparecem estilizados)
- [ ] Número de cartão inválido exibe erro inline
- [ ] Cartão de teste aprovado (`4509 9535 6623 3704`, CVV 123, validade futura) → tela de sucesso
- [ ] Cartão recusado por saldo (`3714 496353 98431`, tipo Amex) → mensagem de recusado + retry
- [ ] Clicar "Tentar Novamente" reseta o formulário

### Pix
- [ ] CPF inválido (< 11 dígitos) exibe erro
- [ ] CPF válido → QR Code exibido
- [ ] Botão "Copiar código Pix" funciona
- [ ] Pedido no DB tem `payment_status = PENDING`

### Boleto
- [ ] Campos obrigatórios validados antes de processar
- [ ] Link do boleto abre em nova aba
- [ ] Pedido no DB tem `payment_status = PENDING`

### Split payment
- [ ] Verificar em `orders.mp_marketplace_fee` = frete + 10% × subtotal_produto
- [ ] Verificar no painel MP que o vendedor recebeu o valor correto

### Regressão (Checkout Pro não quebrou)
- [ ] Acessar `/checkout` → funciona normalmente
- [ ] Pagamento aprovado no Pro ainda funciona

**Commit após validação:**

```bash
git commit --allow-empty -m "test: checkout transparente validado manualmente"
```

---

## Task 6: Substituição final (executar SOMENTE quando CT estiver 100% aprovado)

**Files:**
- Modify: `src/app/routes/user.routes.tsx`

**Step 1: Trocar referência no routes**

Em `user.routes.tsx`, substituir:
```typescript
import { CheckoutPage } from '@pages/checkout/CheckoutPage'
```
por:
```typescript
import { CheckoutPageV2 as CheckoutPage } from '@pages/checkout/CheckoutPageV2'
```

E remover a rota `/checkout-v2` dos dois blocos de export.

**Step 2: Build + smoke test**

```bash
npm run build
```

Testar `/checkout` end-to-end.

**Step 3: Commit**

```bash
git add src/app/routes/user.routes.tsx
git commit -m "feat: substituir Checkout Pro pelo Checkout Transparente em /checkout"
```

**Step 4 (opcional, pós-validação em produção):** arquivar `CheckoutPage.tsx`, `CheckoutPaymentStep.tsx`, edge function `mp-create-preference`.

---

## Notas técnicas importantes

### Cartões de teste MP (Sandbox)
| Cenário | Número | Resultado |
|---|---|---|
| Aprovado | `4509 9535 6623 3704` | `approved` |
| Recusado — saldo | `3714 496353 98431` | `cc_rejected_insufficient_amount` |
| Recusado — dados | `5031 7557 3453 0604` | `cc_rejected_bad_filled_card_number` |
| Pendente | `4235 6477 2802 5682` | `pending` |

### Variáveis de ambiente Supabase (Edge Functions)
Adicionar no Dashboard → Project Settings → Edge Functions → Secrets:
- `MP_MARKETPLACE_FEE_RATE` = `0.10`
- `MP_WEBHOOK_URL` = URL do webhook existente
- `TOKENS_ENCRYPTION_KEY` = já existe

### Idempotência
A edge function gera `X-Idempotency-Key` via `crypto.randomUUID()` em cada chamada. Se o usuário clicar duas vezes rapidamente, o `payment_status !== PENDING` check no pedido previne criação de pagamento duplicado.
