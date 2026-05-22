import { useQuery } from '@tanstack/react-query';
import { supabase } from '../../lib/supabase';
import type { ReviewMediaItem } from '@/types/review';

export interface ProductReview {
  id: string;
  product_id: string;
  user_id: string;
  rating: number;
  quality_rating?: number | null;
  fit_rating?: number | null;
  satisfaction_rating?: number | null;
  content: string;
  review_media: ReviewMediaItem[];
  is_verified_purchase: boolean;
  is_approved: boolean;
  created_at: string;
  order_id: string;
  user?: {
    id: string;
    first_name: string | null;
    last_name: string | null;
  } | null;
}

export interface ReviewSummary {
  averageRating: number;
  totalReviews: number;
  ratingDistribution: {
    5: number;
    4: number;
    3: number;
    2: number;
    1: number;
  };
  verifiedPurchases: number;
}

export interface ProductReviewsData {
  reviews: ProductReview[];
  summary: ReviewSummary;
}

export function useProductReviews(productIdOrSlug: string) {
  return useQuery<ProductReviewsData>({
    queryKey: ['product-reviews', productIdOrSlug],
    queryFn: async (): Promise<ProductReviewsData> => {
      if (!productIdOrSlug) {
        return {
          reviews: [],
          summary: {
            averageRating: 0,
            totalReviews: 0,
            ratingDistribution: { 5: 0, 4: 0, 3: 0, 2: 0, 1: 0 },
            verifiedPurchases: 0
          }
        };
      }

      // Verificar se é UUID, short_id ou slug
      const isUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(productIdOrSlug);
      const isShortId = /^[a-f0-9]{8}$/i.test(productIdOrSlug);
      let actualProductId = productIdOrSlug;

      // Se não for UUID, buscar produto por short_id ou slug para obter o ID
      if (!isUuid) {
        const lookupField = isShortId ? 'short_id' : 'slug';
        const { data: productData, error: productError } = await supabase
          .from('products')
          .select('id')
          .eq(lookupField, productIdOrSlug)
          .single();

        if (productError || !productData) {
          console.warn('⚠️ Produto não encontrado para slug:', productIdOrSlug);
          return {
            reviews: [],
            summary: {
              averageRating: 0,
              totalReviews: 0,
              ratingDistribution: { 5: 0, 4: 0, 3: 0, 2: 0, 1: 0 },
              verifiedPurchases: 0
            }
          };
        }

        actualProductId = productData.id;
      }

      // Buscar reviews aprovados do produto
      const { data, error } = await supabase
        .from('product_reviews')
        .select(`
          id,
          product_id,
          user_id,
          rating,
          quality_rating,
          fit_rating,
          satisfaction_rating,
          content,
          review_media,
          is_verified_purchase,
          is_approved,
          created_at,
          order_id,
          users!product_reviews_user_id_fkey(
            id,
            first_name,
            last_name
          )
        `)
        .eq('product_id', actualProductId)
        .eq('is_approved', true)
        .order('created_at', { ascending: false });

      if (error) {
        console.error('❌ Erro ao buscar reviews do produto:', error);
        throw error;
      }

      const reviews: ProductReview[] = (data || []).map((review) => ({
        id: review.id,
        product_id: review.product_id,
        user_id: review.user_id,
        rating: review.rating,
        quality_rating: review.quality_rating ?? null,
        fit_rating: review.fit_rating ?? null,
        satisfaction_rating: review.satisfaction_rating ?? null,
        content: review.content,
        review_media: (review.review_media as ReviewMediaItem[] | null) ?? [],
        is_verified_purchase: review.is_verified_purchase,
        is_approved: review.is_approved,
        created_at: review.created_at,
        order_id: review.order_id,
        user: review.users && Array.isArray(review.users) && review.users.length > 0 ? {
          id: (review.users[0] as any).id,
          first_name: (review.users[0] as any).first_name,
          last_name: (review.users[0] as any).last_name
        } : (review.users && !Array.isArray(review.users) ? {
          id: (review.users as any).id,
          first_name: (review.users as any).first_name,
          last_name: (review.users as any).last_name
        } : null)
      }));

      // Calcular summary
      const totalReviews = reviews.length;
      
      const averageRating = totalReviews > 0
        ? reviews.reduce((sum, review) => sum + review.rating, 0) / totalReviews
        : 0;
      
      const ratingDistribution = {
        5: reviews.filter(r => r.rating === 5).length,
        4: reviews.filter(r => r.rating === 4).length,
        3: reviews.filter(r => r.rating === 3).length,
        2: reviews.filter(r => r.rating === 2).length,
        1: reviews.filter(r => r.rating === 1).length
      };

      const verifiedPurchases = reviews.filter(r => r.is_verified_purchase).length;

      const summary: ReviewSummary = {
        averageRating: Math.round(averageRating * 10) / 10,
        totalReviews,
        ratingDistribution,
        verifiedPurchases
      };

      return {
        reviews,
        summary
      };
    },
    enabled: !!productIdOrSlug,
    staleTime: 5 * 60 * 1000,
    gcTime: 30 * 60 * 1000,
    retry: 2,
    retryDelay: 1000
  });
}
