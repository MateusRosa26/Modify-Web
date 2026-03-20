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
  isProcessing: boolean;
  error: string | null;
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
      throw new Error(detail);
    }
    if (!data?.success) throw new Error(data?.error ?? 'Resposta inválida do servidor');
    return data as TransparentPaymentResult;
  }, [user]);

  const processCardPayment = useCallback(async ({ orderId, payerEmail, cardInputs }: {
    orderId: string;
    payerEmail: string;
    cardInputs: CardInputs;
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
        installments: 1,
        payer_email: payerEmail,
      };
      // Só incluir issuer_id se existir — MP rejeita null explícito (422)
      if (method.issuer?.id) {
        payload.issuer_id = method.issuer.id;
      }
      return await invokeEdgeFunction(payload);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Erro ao processar cartão';
      setError(msg);
      throw err;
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

  return { isSdkLoaded, processCardPayment, processPixPayment, processBoletoPayment, isProcessing, error };
};
