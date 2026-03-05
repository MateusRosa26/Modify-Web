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
    cardDataOverride?: MPCardFormData;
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
// Guard em tempo de execução — falha explícita se a env var não estiver configurada (H-3)
const MP_PUBLIC_KEY = import.meta.env.VITE_MP_PUBLIC_KEY as string | undefined;
if (!MP_PUBLIC_KEY) {
  throw new Error('[useTransparentPayment] VITE_MP_PUBLIC_KEY não configurada. Adicione ao .env antes de usar o checkout transparente.');
}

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
          if (mountError) {
            console.error('[MP CardForm] Erro ao montar formulário:', mountError);
          } else {
            console.log('[MP CardForm] Formulário montado com sucesso');
          }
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
      try {
        cardFormRef.current.unmount();
      } catch { /* SDK pode lançar "CardForm is not mounted" se havia operações assíncronas pendentes */ }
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

  // cardDataOverride permite usar dados direto do ref após dispatch de submit (H-4: evita duplo clique)
  const processCardPayment = useCallback(async ({ orderId, payerEmail, cardDataOverride }: {
    orderId: string;
    payerEmail: string;
    cardDataOverride?: MPCardFormData;
  }): Promise<TransparentPaymentResult> => {
    const data = cardDataOverride ?? pendingCardData;
    if (!data) throw new Error('Dados do cartão não disponíveis. Submeta o formulário primeiro.');
    setIsProcessing(true);
    setError(null);
    try {
      return await invokeEdgeFunction({
        order_id: orderId,
        payment_type: 'credit_card',
        token: data.token,
        payment_method_id: data.paymentMethodId,
        issuer_id: data.issuerId,
        installments: parseInt(data.installments) || 1,
        payer_email: payerEmail || data.cardholderEmail,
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
