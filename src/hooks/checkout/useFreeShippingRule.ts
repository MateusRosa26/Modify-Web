import { useQuery } from '@tanstack/react-query';
import { supabase } from '@lib/supabase';

export interface FreeShippingRule {
  enabled: boolean;
  minAmount: number;
}

async function fetchFreeShippingRule(): Promise<FreeShippingRule> {
  const { data, error } = await supabase
    .from('site_settings')
    .select('key, value')
    .in('key', ['free_shipping_enabled', 'free_shipping_min_amount']);

  if (error) {
    console.warn('[useFreeShippingRule] Erro ao buscar configurações:', error.message);
    return { enabled: false, minAmount: 400 };
  }

  const map = Object.fromEntries((data ?? []).map((row) => [row.key, row.value]));
  return {
    enabled: map['free_shipping_enabled'] === true,
    minAmount: Number(map['free_shipping_min_amount'] ?? 400),
  };
}

export function useFreeShippingRule(): FreeShippingRule & { isLoaded: boolean } {
  const { data, isFetched } = useQuery({
    queryKey: ['site_settings', 'free_shipping'],
    queryFn: fetchFreeShippingRule,
    staleTime: 5 * 60 * 1000, // 5 minutos — evita requisições desnecessárias
    gcTime: 10 * 60 * 1000,
  });

  return { ...(data ?? { enabled: false, minAmount: 400 }), isLoaded: isFetched };
}
