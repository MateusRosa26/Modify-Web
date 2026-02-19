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

const delay = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

/** Converte resposta da Edge Function { cheapest, fastest } em ShippingOption[] */
function mapMeQuoteToShippingOptions(data: unknown): ShippingOption[] {
  if (!data || typeof data !== 'object') return [];
  const d = data as { cheapest?: MeQuoteOption; fastest?: MeQuoteOption };
  const options: ShippingOption[] = [];
  if (d.cheapest) {
    options.push({
      id: String(d.cheapest.id ?? d.cheapest.service_id),
      name: d.cheapest.name ?? 'Entrega econômica',
      price: Number(d.cheapest.price ?? 0),
      estimatedDays: Number(d.cheapest.delivery_time ?? 0),
      company: typeof d.cheapest.company === 'string' ? d.cheapest.company : (d.cheapest.company as { name?: string })?.name ?? '',
    });
  }
  if (d.fastest && d.fastest.id !== d.cheapest?.id) {
    options.push({
      id: String(d.fastest.id ?? d.fastest.service_id),
      name: d.fastest.name ?? 'Entrega rápida',
      price: Number(d.fastest.price ?? 0),
      estimatedDays: Number(d.fastest.delivery_time ?? 0),
      company: typeof d.fastest.company === 'string' ? d.fastest.company : (d.fastest.company as { name?: string })?.name ?? '',
    });
  }
  return options;
}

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
            if (attempt >= MAX_QUOTE_ATTEMPTS) {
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
          if (attempt >= MAX_QUOTE_ATTEMPTS) {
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

