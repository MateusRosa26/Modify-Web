/**
 * Cotação de frete no checkout via Edge Function me-shipping-quote (Melhor Envio).
 * O token do Melhor Envio fica apenas no servidor; não há token nem fallback simulado no front.
 */
import { useState, useEffect, useCallback, useRef, useMemo } from 'react';
import { useCart } from '@contexts/CartContext';
import { useUserAddresses } from '@hooks/user/use-user-addresses';
import useMelhorEnvio from '@hooks/shipment/use-melhor-envio';

export interface ShippingOption {
  id: string;
  name: string;
  price: number;
  estimatedDays: number;
  company: string;
}

interface UseShippingCalculationProps {
  selectedAddressId: string | null;
}

/** Formato da opção retornada pela Edge Function me-shipping-quote (cheapest / fastest) */
interface MeQuoteOption {
  id: number;
  name: string;
  company: string;
  price: number;
  delivery_time: number;
  service_id?: number;
}

const MAX_QUOTE_ATTEMPTS = 3;
const RETRY_DELAY_MS = 1500;

/** Erros 4xx (ex.: 404 Not Found) não melhoram com retry; só retentamos em 5xx ou falha de rede. */
function isRetryableError(
  message: string | undefined,
  status: number | undefined
): boolean {
  if (status != null && status >= 400 && status < 500) return false;
  if (!message || typeof message !== 'string') return true;
  const lower = message.toLowerCase();
  if (lower.includes('404') || lower.includes('not found')) return false;
  if (lower.includes('400') || lower.includes('missing') || lower.includes('invalid')) return false;
  if (lower.includes('401') || lower.includes('unauthorized')) return false;
  if (lower.includes('403') || lower.includes('forbidden')) return false;
  return true;
}

const delay = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

/** Extrai nome da transportadora de forma segura (pode vir como string ou { name: string }) */
function extractCompanyName(company: unknown): string {
  if (typeof company === 'string') return company;
  if (company && typeof company === 'object' && 'name' in company) return String((company as { name?: string }).name ?? '');
  return '';
}

/** Converte uma opção da Edge Function em ShippingOption, retornando null se inválida */
function parseQuoteOption(option: MeQuoteOption | undefined, fallbackName: string): ShippingOption | null {
  if (!option) return null;
  const id = option.id ?? option.service_id;
  if (id == null) return null;
  return {
    id: String(id),
    name: option.name ?? fallbackName,
    price: Number(option.price ?? 0),
    estimatedDays: Number(option.delivery_time ?? 0),
    company: extractCompanyName(option.company),
  };
}

/** Converte resposta da Edge Function { cheapest, fastest } em ShippingOption[] */
function mapMeQuoteToShippingOptions(data: unknown): ShippingOption[] {
  if (!data || typeof data !== 'object') return [];
  const d = data as { cheapest?: MeQuoteOption; fastest?: MeQuoteOption };
  const options: ShippingOption[] = [];
  const cheapest = parseQuoteOption(d.cheapest, 'Entrega econômica');
  if (cheapest) options.push(cheapest);
  const fastest = parseQuoteOption(d.fastest, 'Entrega rápida');
  if (fastest && fastest.id !== cheapest?.id) options.push(fastest);
  return options;
}

// Exportados para testes unitários
export { isRetryableError, extractCompanyName, parseQuoteOption, mapMeQuoteToShippingOptions };

export const useShippingCalculation = ({
  selectedAddressId,
}: UseShippingCalculationProps) => {
  const { checkoutItems: cartItems } = useCart();
  const { addresses } = useUserAddresses();
  const { getShippingQuotes } = useMelhorEnvio();
  const [shippingOptions, setShippingOptions] = useState<ShippingOption[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const calculateQuotes = useCallback(async () => {
    if (!selectedAddressId) {
      setShippingOptions([]);
      return;
    }

    const destinationAddress = addresses.find((a) => a.id === selectedAddressId);
    if (!destinationAddress) {
      setError('Endereço de destino não encontrado');
      setShippingOptions([]);
      return;
    }

    if (cartItems.length === 0) {
      setShippingOptions([]);
      setError(null);
      return;
    }

    const cep = destinationAddress.postal_code.replace(/\D/g, '');
    if (cep.length !== 8) {
      setError('CEP do endereço inválido.');
      setShippingOptions([]);
      return;
    }

    const items = cartItems.map((item) => ({
      product_id: item.productId,
      quantity: item.quantity,
    }));

    setIsLoading(true);
    setError(null);

    let lastError: string = 'Não foi possível obter as cotações de frete. Tente novamente.';
    let attempt = 0;

    try {
      while (attempt < MAX_QUOTE_ATTEMPTS) {
        attempt += 1;
        try {
          const result = await getShippingQuotes(cep, items);

          if (!result.success) {
            lastError =
              typeof result.data === 'string'
                ? result.data
                : lastError;
            const status = 'status' in result ? (result as { status?: number }).status : undefined;
            const retryable = isRetryableError(typeof result.data === 'string' ? result.data : undefined, status);
            if (!retryable || attempt >= MAX_QUOTE_ATTEMPTS) {
              setError(lastError);
              setShippingOptions([]);
              return;
            }
            await delay(RETRY_DELAY_MS);
            continue;
          }

          const options = mapMeQuoteToShippingOptions(result.data);
          if (options.length === 0) {
            lastError = 'Nenhuma opção de frete disponível para este endereço.';
            if (attempt >= MAX_QUOTE_ATTEMPTS) {
              setError(lastError);
              setShippingOptions([]);
              return;
            }
            await delay(RETRY_DELAY_MS);
            continue;
          }

          setShippingOptions(options);
          return;
        } catch (err) {
          console.error(`Erro ao calcular frete (Melhor Envio), tentativa ${attempt}/${MAX_QUOTE_ATTEMPTS}:`, err);
          lastError = err instanceof Error ? err.message : lastError;
          const retryable = isRetryableError(err instanceof Error ? err.message : undefined, undefined);
          if (!retryable || attempt >= MAX_QUOTE_ATTEMPTS) {
            setError(lastError);
            setShippingOptions([]);
            return;
          }
          await delay(RETRY_DELAY_MS);
        }
      }
    } finally {
      setIsLoading(false);
    }
  }, [selectedAddressId, addresses, cartItems, getShippingQuotes]);

  const calculateQuotesRef = useRef(calculateQuotes);
  calculateQuotesRef.current = calculateQuotes;

  /** Chave estável: só recalcular quando endereço ou itens do carrinho mudarem (evita loop por referências novas de addresses/cartItems). */
  const requestKey = useMemo(
    () =>
      selectedAddressId && addresses.length > 0
        ? `${selectedAddressId}-${addresses.find((a) => a.id === selectedAddressId)?.postal_code ?? ''}-${cartItems.map((i) => `${i.productId}:${i.quantity}`).sort().join(',')}`
        : '',
    [selectedAddressId, addresses, cartItems]
  );

  useEffect(() => {
    if (requestKey) {
      calculateQuotesRef.current();
    } else {
      setShippingOptions([]);
      setError(null);
    }
  }, [requestKey]);

  return {
    shippingOptions,
    isLoading,
    error,
    recalculate: calculateQuotes,
  };
};

