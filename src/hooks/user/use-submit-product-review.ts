import { useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@lib/supabase';
import { useAuthSupabase } from '@hooks/auth/use-auth-supabase';
import type { ReviewMediaItem } from '@/types/review';

export interface SubmitProductReviewPayload {
  orderId: string;
  productId: string;
  sellerId: string;
  rating: number;
  content?: string;
  quality_rating?: number | null;
  fit_rating?: number | null;
  satisfaction_rating?: number | null;
  review_media?: ReviewMediaItem[];
}

export function useSubmitProductReview() {
  const { user } = useAuthSupabase();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (payload: SubmitProductReviewPayload) => {
      if (!user?.id) throw new Error('Usuário não autenticado');

      const now = new Date().toISOString();
      const { data, error } = await supabase
        .from('product_reviews')
        .insert({
          product_id: payload.productId,
          user_id: user.id,
          order_id: payload.orderId,
          rating: payload.rating,
          content: payload.content ?? '',
          quality_rating: payload.quality_rating ?? null,
          fit_rating: payload.fit_rating ?? null,
          satisfaction_rating: payload.satisfaction_rating ?? null,
          review_media: payload.review_media ?? [],
          is_verified_purchase: true,
          is_approved: true,
          created_at: now,
          updated_at: now,
        })
        .select('id')
        .single();

      if (error) throw error;
      return data;
    },
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: ['order-reviews-status', variables.orderId] });
      queryClient.invalidateQueries({ queryKey: ['product-reviews', variables.productId] });
      queryClient.invalidateQueries({ queryKey: ['store-reviews', variables.sellerId] });
      queryClient.invalidateQueries({ queryKey: ['user-orders'] });
    },
  });
}
