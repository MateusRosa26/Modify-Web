import { useQuery } from '@tanstack/react-query';
import { supabase } from '@lib/supabase';
import { useAuthSupabase } from '@hooks/auth/use-auth-supabase';

/**
 * Retorna os product_id já avaliados pelo usuário no pedido.
 * Usado para mostrar "Avaliar este produto" vs "Você já avaliou" por item.
 */
export function useOrderReviewsStatus(orderId: string | null) {
  const { user } = useAuthSupabase();

  const { data: reviewedProductIds, ...rest } = useQuery({
    queryKey: ['order-reviews-status', orderId, user?.id],
    queryFn: async (): Promise<Set<string>> => {
      if (!orderId || !user?.id) return new Set();

      const { data, error } = await supabase
        .from('product_reviews')
        .select('product_id')
        .eq('order_id', orderId)
        .eq('user_id', user.id);

      if (error) {
        console.error('Erro ao buscar status de avaliações do pedido:', error);
        throw error;
      }

      return new Set((data || []).map((row) => row.product_id));
    },
    enabled: !!orderId && !!user?.id,
    staleTime: 2 * 60 * 1000,
    gcTime: 10 * 60 * 1000,
  });

  return {
    reviewedProductIds: reviewedProductIds ?? new Set<string>(),
    isReviewed: (productId: string) => (reviewedProductIds ?? new Set()).has(productId),
    ...rest,
  };
}
