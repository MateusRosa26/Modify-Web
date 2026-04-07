// src/hooks/checkout/useTransparentPayment.ts
import { useState, useEffect, useRef, useCallback } from 'react';
import { supabase } from '@lib/supabase';
import { useAuthSupabase } from '@hooks/auth/use-auth-supabase';

declare global {
  interface Window {
    MercadoPago: new (publicKey: string, options?: { locale: string }) => MPInstance;
  }
}

interface MPInstance {
  createCardToken: (data: {
    cardNumber: string;
    cardholderName: string;
    cardExpirationMonth: string;
    cardExpirationYear: string;
    securityCode: string;
    identificationType: string;
    identificationNumber: string;
  }) => Promise<{ id: string }>;
  getPaymentMethods: (options: { bin: string }) => Promise<{
    results: Array<{ id: string; payment_type_id: string; issuer: { id: string } | null }>;
  }>;
  getInstallments: (options: {
    amount: string;
    bin: string;
    payment_type_id?: string;
  }) => Promise<Array<{
    payment_method_id: string;
    payment_type_id: string;
    issuer: { id: string; name: string };
    payer_costs: Array<{
      installments: number;
      installment_rate: number;
      installment_amount: number;
      total_amount: number;
      labels: string[];
      recommended_message: string;
    }>;
  }>>;
}

export interface InstallmentOption {
  installments: number;
  installmentAmount: number;
  totalAmount: number;
  interestFree: boolean;
  label: string;
}

export interface CardInputs {
  cardNumber: string;    // com espaços: "4111 1111 1111 1111"
  cardholderName: string;
  expiry: string;        // "MM/AA"
  cvv: string;
  cpf: string;
  cardType: 'credit' | 'debit';
}

export interface TransparentPaymentResult {
  payment_id: number;
  status: string;
  status_detail?: string;
  order_id: string;
  three_ds_info?: {
    external_resource_url: string;
    creq?: string;
    acs_url?: string;
  };
  qr_code?: string;
  qr_code_base64?: string;
  ticket_url?: string;
  barcode?: string;
}

export interface UseTransparentPaymentReturn {
  isSdkLoaded: boolean;
  processCardPayment: (params: {
    orderId: string;
    payerEmail: string;
    cardInputs: CardInputs;
    installments?: number;
  }) => Promise<TransparentPaymentResult>;
  processPixPayment: (params: {
    orderId: string;
    payerEmail: string;
    payerCpf: string;
  }) => Promise<TransparentPaymentResult>;
  getCardBrand: (bin: string) => Promise<{ brand: string; issuerId: string | null } | null>;
  getInstallmentOptions: (bin: string, amount: number) => Promise<InstallmentOption[]>;
  isProcessing: boolean;
  error: string | null;
}

/**
 * Mapeia códigos de erro do Mercado Pago para mensagens amigáveis em pt-BR.
 * Cobre status_detail de rejeições e mensagens de erro da API (422, 400, etc.).
 */
const MP_ERROR_MESSAGES: Record<string, string> = {
  // ── Rejeições de cartão (status_detail) ──
  cc_rejected_insufficient_amount: 'Saldo insuficiente no cartão. Verifique seu limite ou tente outro cartão.',
  cc_rejected_bad_filled_card_number: 'Número do cartão inválido. Confira os dados e tente novamente.',
  cc_rejected_bad_filled_date: 'Data de validade incorreta. Confira os dados e tente novamente.',
  cc_rejected_bad_filled_security_code: 'CVV incorreto. Confira os dados e tente novamente.',
  cc_rejected_bad_filled_other: 'Dados do cartão incorretos. Confira e tente novamente.',
  cc_rejected_card_disabled: 'Cartão desabilitado. Entre em contato com o banco ou use outro cartão.',
  cc_rejected_max_attempts: 'Limite de tentativas atingido. Tente com outro cartão ou aguarde alguns minutos.',
  cc_rejected_duplicated_payment: 'Pagamento duplicado. Verifique se já não existe uma cobrança para este pedido.',
  cc_rejected_high_risk: 'Pagamento recusado por segurança. Tente outro meio de pagamento.',
  cc_rejected_card_type_not_allowed: 'Este tipo de cartão não é aceito. Tente outro cartão.',
  cc_rejected_other_reason: 'Pagamento recusado pelo banco. Tente outro cartão ou entre em contato com o banco.',
  cc_rejected_call_for_authorize: 'Pagamento não autorizado. Entre em contato com o banco para liberar a compra.',
  cc_rejected_blacklist: 'Pagamento não pôde ser processado. Tente outro meio de pagamento.',
  cc_rejected_invalid_installments: 'Número de parcelas inválido para este cartão. Escolha outra opção de parcelamento.',
  cc_rejected_fraud: 'Pagamento recusado por segurança. Tente outro meio de pagamento.',
  // ── Erros de API / processamento ──
  not_result_by_params: 'Dados do cartão incorretos ou não reconhecidos. Confira o número, validade e CVV.',
  invalid_card_number: 'Número do cartão inválido. Confira os dados e tente novamente.',
  invalid_expiry_date: 'Data de validade inválida. Confira e tente novamente.',
  invalid_security_code: 'CVV inválido. Confira e tente novamente.',
  invalid_identification_number: 'CPF inválido. Confira o número e tente novamente.',
  invalid_payment_method: 'Método de pagamento não aceito. Tente outro cartão.',
  invalid_card: 'Cartão inválido. Confira os dados ou tente outro cartão.',
  invalid_token: 'Erro ao processar os dados do cartão. Tente novamente.',
  card_number_not_found: 'Número do cartão não encontrado. Confira os dados e tente novamente.',
  pending_capture: 'Pagamento em processamento. Aguarde a confirmação.',
  pending_review_manual: 'Pagamento em análise. Você será notificado em breve.',
  pending_contingency: 'Pagamento em processamento. Aguarde a confirmação.',
  // Erros de lock otimista (race condition de pagamento duplo)
  'Pagamento já está sendo processado. Aguarde.': 'Pagamento já está sendo processado. Aguarde alguns segundos e tente novamente.',
};

/** Fallback genérico por prefixo do código */
const MP_ERROR_FALLBACKS: Array<[string, string]> = [
  ['cc_rejected_', 'Pagamento recusado pelo banco. Verifique os dados ou tente outro cartão.'],
  ['pending_', 'Pagamento em processamento. Aguarde a confirmação.'],
  ['invalid_', 'Dados de pagamento inválidos. Confira e tente novamente.'],
];

/**
 * Traduz uma mensagem/código de erro do Mercado Pago para texto amigável.
 * Tenta match exato → match por prefixo → mensagem genérica amigável.
 */
const MP_TRANSLATED_VALUES = new Set(Object.values(MP_ERROR_MESSAGES));

export function translateMpError(raw: string): string {
  if (!raw) return 'Erro ao processar pagamento. Tente novamente.';

  // Já traduzido anteriormente — evitar re-processamento
  if (MP_TRANSLATED_VALUES.has(raw)) return raw;

  // Match exato por código
  const exact = MP_ERROR_MESSAGES[raw];
  if (exact) return exact;

  // Match em qualquer parte da string (erros às vezes vêm como "error: <code>")
  for (const [code, msg] of Object.entries(MP_ERROR_MESSAGES)) {
    if (raw.includes(code)) return msg;
  }

  // Match por prefixo
  for (const [prefix, msg] of MP_ERROR_FALLBACKS) {
    if (raw.includes(prefix)) return msg;
  }

  // Fallback genérico para códigos não reconhecidos
  return 'Erro ao processar pagamento. Confira os dados e tente novamente.';
}

const MP_SDK_URL = 'https://sdk.mercadopago.com/js/v2';
const MP_PUBLIC_KEY = import.meta.env.VITE_MP_PUBLIC_KEY as string | undefined;
if (!MP_PUBLIC_KEY) {
  throw new Error('[useTransparentPayment] VITE_MP_PUBLIC_KEY não configurada.');
}

/**
 * Mapa de bandeira crédito → débito no Mercado Pago.
 * Em cartões múltiplos brasileiros o getPaymentMethods frequentemente
 * retorna apenas a variante crédito para o BIN; precisamos derivar o
 * payment_method_id de débito a partir da bandeira detectada.
 */
const CREDIT_TO_DEBIT_MAP: Record<string, string> = {
  visa: 'debvisa',
  master: 'debmaster',
  elo: 'debelo',
  cabal: 'debcabal',
  maestro: 'maestro',
  hipercard: 'debhiper',
  amex: 'debamex',
  // Identidades que já são débito (idempotente)
  debvisa: 'debvisa',
  debmaster: 'debmaster',
  debelo: 'debelo',
  debcabal: 'debcabal',
  debhiper: 'debhiper',
  debamex: 'debamex',
};

export const useTransparentPayment = (): UseTransparentPaymentReturn => {
  const { user } = useAuthSupabase();
  const [isSdkLoaded, setIsSdkLoaded] = useState(false);
  const [isProcessing, setIsProcessing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const mpInstanceRef = useRef<MPInstance | null>(null);

  useEffect(() => {
    if (window.MercadoPago) {
      mpInstanceRef.current = new window.MercadoPago(MP_PUBLIC_KEY!, { locale: 'pt-BR' });
      setIsSdkLoaded(true);
      return;
    }
    const script = document.createElement('script');
    script.src = MP_SDK_URL;
    script.async = true;
    script.onload = () => {
      mpInstanceRef.current = new window.MercadoPago(MP_PUBLIC_KEY!, { locale: 'pt-BR' });
      setIsSdkLoaded(true);
    };
    script.onerror = () => setError('Falha ao carregar SDK de pagamento.');
    document.body.appendChild(script);
  }, []);

  const invokeEdgeFunction = useCallback(async (payload: Record<string, unknown>): Promise<TransparentPaymentResult> => {
    if (!user) throw new Error('Usuário não autenticado');
    const { data, error: fnError } = await supabase.functions.invoke('mp-process-payment', { body: payload });
    if (fnError) {
      let detail = fnError.message;
      try {
        const ctx = (fnError as { context?: Response }).context;
        if (ctx) {
          const body = await ctx.json() as { error?: string };
          if (body?.error) detail = body.error;
        }
      } catch { /* ignora */ }
      throw new Error(translateMpError(detail));
    }
    if (!data?.success) throw new Error(translateMpError(data?.error ?? 'Resposta inválida do servidor'));
    return data as TransparentPaymentResult;
  }, [user]);

  const processCardPayment = useCallback(async ({ orderId, payerEmail, cardInputs, installments = 1 }: {
    orderId: string;
    payerEmail: string;
    cardInputs: CardInputs;
    installments?: number;
  }): Promise<TransparentPaymentResult> => {
    if (!mpInstanceRef.current) throw new Error('SDK de pagamento não carregado.');
    setIsProcessing(true);
    setError(null);
    try {
      const rawNumber = cardInputs.cardNumber.replace(/\s/g, '');
      if (rawNumber.length < 13) throw new Error('Número do cartão inválido.');

      const pm = await mpInstanceRef.current.getPaymentMethods({ bin: rawNumber.slice(0, 8) });
      const isDebit = cardInputs.cardType === 'debit';
      const expectedType = isDebit ? 'debit_card' : 'credit_card';

      // 1. Tentar match direto pelo tipo esperado
      let method = pm.results.find(r => r.payment_type_id === expectedType);

      // 2. Se o match direto retornou um resultado sem ID (BINs exóticos),
      //    tentar derivar o payment_method_id via mapa de bandeiras.
      if (method && !method.id && isDebit) {
        const creditMethod = pm.results.find(r => r.payment_type_id === 'credit_card' && r.id);
        if (creditMethod) {
          const debitId = CREDIT_TO_DEBIT_MAP[creditMethod.id];
          if (debitId) {
            method = { id: debitId, payment_type_id: 'debit_card', issuer: creditMethod.issuer ?? method.issuer };
          }
        }
      }

      // 3. Se o usuário selecionou débito mas o BIN só retornou crédito,
      //    derivar o payment_method_id de débito a partir da bandeira de crédito.
      //    Cartões múltiplos brasileiros frequentemente só retornam credit_card no BIN.
      if (!method && isDebit) {
        const creditMethod = pm.results.find(r => r.payment_type_id === 'credit_card');
        if (creditMethod) {
          const debitId = CREDIT_TO_DEBIT_MAP[creditMethod.id];
          if (debitId) {
            method = {
              id: debitId,
              payment_type_id: 'debit_card',
              issuer: creditMethod.issuer,
            };
          } else {
            throw new Error('Esta bandeira de cartão não suporta débito no Mercado Pago. Tente crédito ou outro cartão.');
          }
        }
      }

      if (!method || !method.id) throw new Error('Cartão não reconhecido ou não suporta este tipo de pagamento. Verifique o número.');

      console.log('[Checkout] Payment method resolved:', {
        payment_method_id: method.id,
        payment_type_id: method.payment_type_id,
        issuer_id: method.issuer?.id,
        isDebit,
        bin: rawNumber.slice(0, 6),
        results_count: pm.results.length,
        results_types: pm.results.map((r: { id: string; payment_type_id: string }) => `${r.id}:${r.payment_type_id}`),
      });

      const [expiryMonth, expiryRaw] = cardInputs.expiry.split('/');
      const expiryYear = expiryRaw?.length === 2 ? `20${expiryRaw}` : expiryRaw;
      if (!expiryMonth || !expiryYear) throw new Error('Validade inválida.');

      const tokenResponse = await mpInstanceRef.current.createCardToken({
        cardNumber: rawNumber,
        cardholderName: cardInputs.cardholderName,
        cardExpirationMonth: expiryMonth.padStart(2, '0'),
        cardExpirationYear: expiryYear,
        securityCode: cardInputs.cvv,
        identificationType: 'CPF',
        identificationNumber: cardInputs.cpf.replace(/\D/g, ''),
      });

      const payload: Record<string, unknown> = {
        order_id: orderId,
        payment_type: method.payment_type_id,
        token: tokenResponse.id,
        payment_method_id: method.id,
        installments,
        payer_email: payerEmail,
        payer_cpf: cardInputs.cpf.replace(/\D/g, ''),
      };
      // Só incluir issuer_id se existir — MP rejeita null explícito (422)
      if (method.issuer?.id) {
        payload.issuer_id = method.issuer.id;
      }
      return await invokeEdgeFunction(payload);
    } catch (err) {
      const raw = err instanceof Error ? err.message : 'Erro ao processar cartão';
      const msg = translateMpError(raw);
      setError(msg);
      throw new Error(msg);
    } finally {
      setIsProcessing(false);
    }
  }, [invokeEdgeFunction]);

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
      const raw = err instanceof Error ? err.message : 'Erro ao gerar Pix';
      const msg = translateMpError(raw);
      setError(msg);
      throw new Error(msg);
    } finally {
      setIsProcessing(false);
    }
  }, [invokeEdgeFunction]);

  const getInstallmentOptions = useCallback(async (bin: string, amount: number): Promise<InstallmentOption[]> => {
    if (!mpInstanceRef.current || bin.length < 6) return [];
    try {
      const result = await mpInstanceRef.current.getInstallments({
        amount: amount.toFixed(2),
        bin,
      });
      if (!result.length || !result[0].payer_costs) return [];
      return result[0].payer_costs.map(cost => ({
        installments: cost.installments,
        installmentAmount: cost.installment_amount,
        totalAmount: cost.total_amount,
        interestFree: cost.installment_rate === 0,
        label: cost.recommended_message,
      }));
    } catch {
      return [];
    }
  }, []);

  const getCardBrand = useCallback(async (bin: string): Promise<{ brand: string; issuerId: string | null } | null> => {
    if (!mpInstanceRef.current || bin.length < 6) return null;
    try {
      const pm = await mpInstanceRef.current.getPaymentMethods({ bin });
      const method = pm.results.find(r => r.payment_type_id === 'credit_card') || pm.results[0];
      if (!method) return null;
      return { brand: method.id, issuerId: method.issuer?.id ?? null };
    } catch {
      return null;
    }
  }, []);

  return { isSdkLoaded, processCardPayment, processPixPayment, getCardBrand, getInstallmentOptions, isProcessing, error };
};
