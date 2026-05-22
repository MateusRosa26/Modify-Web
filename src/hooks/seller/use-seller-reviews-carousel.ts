import { useQuery } from "@tanstack/react-query";
import { supabase } from "@lib/supabase";
import type { ReviewMediaItem } from '@/types/review';

export interface CarouselReview {
  id: string;
  author: string;
  rating: number;
  comment: string;
  image: string;
  is_verified: boolean;
  review_media: ReviewMediaItem[];
}

export function useSellerReviewsCarousel(sellerId: string) {
  const {
    data: reviews,
    isLoading,
    error,
    refetch,
  } = useQuery({
    queryKey: ["seller-reviews-carousel", sellerId],
    queryFn: async (): Promise<CarouselReview[]> => {
      console.log("🎠 Buscando reviews para carrossel do vendedor:", sellerId);

      // Query otimizada usando JOIN direto
      const { data, error } = await supabase
        .rpc('get_seller_reviews_optimized', {
          seller_id_param: sellerId,
          limit_param: 10
        });

      if (error) {
        console.error("❌ Erro ao buscar reviews do carrossel:", error);
        throw new Error("Erro ao buscar avaliações");
      }

      // Mapear para formato do carrossel (dados já vêm otimizados da função)
      const carouselReviews: CarouselReview[] = (data || []).map((review: any) => ({
        id: review.id,
        author: `${review.first_name || ''} ${review.last_name || ''}`.trim() || 'Usuário',
        rating: review.rating,
        comment: review.content,
        image: review.product_image || "",
        is_verified: review.is_verified_purchase,
        review_media: Array.isArray(review.review_media) ? review.review_media : [],
      }));

      console.log(`✅ ${carouselReviews.length} reviews encontrados para carrossel`);
      return carouselReviews;
    },
    enabled: !!sellerId,
    staleTime: 5 * 60 * 1000, // 5 minutos
  });

  return {
    reviews: reviews || [],
    isLoading,
    error,
    refetch,
  };
}
