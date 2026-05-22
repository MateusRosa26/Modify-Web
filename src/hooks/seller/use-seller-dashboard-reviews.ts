import { useQuery } from "@tanstack/react-query";
import { supabase } from "@lib/supabase";
import { useAuthSupabase } from "@hooks/auth/use-auth-supabase";
import type { ReviewMediaItem } from "@/types/review";

export type SellerDashboardReview = {
  id: string;
  product_id: string;
  product_name: string;
  product_image: string;
  user_id: string;
  user_name: string;
  rating: number;
  quality_rating: number;
  fit_rating: number;
  satisfaction_rating: number;
  content: string;
  review_media: ReviewMediaItem[];
  is_verified_purchase: boolean;
  is_approved: boolean;
  created_at: string;
  order_id: string;
};

export function useSellerDashboardReviews() {
  const { user } = useAuthSupabase();

  const {
    data: reviews,
    isLoading,
    error,
    refetch,
  } = useQuery({
    queryKey: ["seller-dashboard-reviews", user?.id],
    queryFn: async (): Promise<SellerDashboardReview[]> => {
      console.log("📊 Buscando avaliações para dashboard do vendedor");

      if (!user) {
        throw new Error("Usuário não autenticado");
      }

      // Buscar o perfil do vendedor
      const { data: sellerProfile } = await supabase
        .from('seller_profiles')
        .select('id')
        .eq('user_id', user.id)
        .single();

      if (!sellerProfile) {
        throw new Error("Perfil de vendedor não encontrado");
      }

      // Buscar todas as avaliações dos produtos do vendedor
      const { data, error } = await supabase
        .from('product_reviews')
        .select(`
          id,
          product_id,
          rating,
          quality_rating,
          fit_rating,
          satisfaction_rating,
          content,
          is_verified_purchase,
          is_approved,
          created_at,
          order_id,
          review_media,
          products!inner(
            id,
            name,
            seller_id,
            product_images(
              id,
              image,
              is_primary
            )
          ),
          users!product_reviews_user_id_fkey(
            id,
            first_name,
            last_name
          )
        `)
        .eq('products.seller_id', sellerProfile.id)
        .eq('is_approved', true)
        .order('created_at', { ascending: false });

      if (error) {
        console.error("❌ Erro ao buscar avaliações do dashboard:", error);
        throw new Error("Erro ao buscar avaliações");
      }

      const dashboardReviews: SellerDashboardReview[] = (data || []).map((review: any) => ({
        id: review.id,
        product_id: review.product_id,
        product_name: review.products?.name || '',
        product_image: review.products?.product_images?.[0]?.image || '',
        user_id: review.users?.id || '',
        user_name: `${review.users?.first_name || ''} ${review.users?.last_name || ''}`.trim() || 'Usuário',
        rating: review.rating,
        quality_rating: review.quality_rating,
        fit_rating: review.fit_rating,
        satisfaction_rating: review.satisfaction_rating,
        content: review.content,
        review_media: review.review_media ?? [],
        is_verified_purchase: review.is_verified_purchase,
        is_approved: review.is_approved,
        created_at: review.created_at,
        order_id: review.order_id
      }));

      console.log(`✅ ${dashboardReviews.length} avaliações encontradas para o dashboard`);
      return dashboardReviews;
    },
    enabled: !!user,
    staleTime: 2 * 60 * 1000, // 2 minutos
    gcTime: 10 * 60 * 1000, // 10 minutos
    retry: 2,
    retryDelay: 1000,
  });

  return {
    reviews: reviews || [],
    isLoading,
    error,
    refetch,
  };
}
