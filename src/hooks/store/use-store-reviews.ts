import { useQuery } from '@tanstack/react-query';
import { supabase } from '@lib/supabase';
import type { ReviewMediaItem } from '@/types/review';

export interface StoreReview {
  id: string;
  product_id: string;
  product_name: string;
  product_image: string | null;
  user_id: string;
  user_name: string;
  rating: number;
  quality_rating: number | null;
  fit_rating: number | null;
  satisfaction_rating: number | null;
  content: string;
  review_media: ReviewMediaItem[];
  is_verified_purchase: boolean;
  created_at: string;
}

export function useStoreReviews(sellerId: string | null) {
  const {
    data: reviews,
    isLoading,
    error,
    refetch,
  } = useQuery({
    queryKey: ['store-reviews', sellerId],
    queryFn: async (): Promise<StoreReview[]> => {
      if (!sellerId) {
        return [];
      }

      console.log('📊 Buscando avaliações públicas da loja:', sellerId);

      // Primeiro, buscar os IDs dos produtos do vendedor
      const { data: productsData, error: productsError } = await supabase
        .from('products')
        .select('id')
        .eq('seller_id', sellerId);

      if (productsError) {
        console.error('❌ Erro ao buscar produtos do vendedor:', productsError);
        throw new Error('Erro ao buscar produtos do vendedor');
      }

      if (!productsData || productsData.length === 0) {
        console.log('⚠️ Nenhum produto encontrado para o vendedor');
        return [];
      }

      const productIds = productsData.map(p => p.id);
      console.log(`📦 ${productIds.length} produtos encontrados para o vendedor`);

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
          review_media,
          is_verified_purchase,
          created_at,
          products(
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
        .in('product_id', productIds)
        .eq('is_approved', true)
        .order('created_at', { ascending: false });

      if (error) {
        console.error('❌ Erro ao buscar avaliações da loja:', error);
        throw new Error('Erro ao buscar avaliações');
      }

      console.log(`📝 ${data?.length || 0} avaliações brutas retornadas do banco`);

      const storeReviews: StoreReview[] = (data || []).map((review: any) => {
        // Lidar com produtos que podem vir como array ou objeto único
        const products = Array.isArray(review.products) 
          ? review.products[0] 
          : review.products;
        
        // Lidar com users que podem vir como array ou objeto único
        const users = Array.isArray(review.users)
          ? review.users[0]
          : review.users;
        
        // Encontrar imagem primária do produto ou primeira imagem
        const productImages = products?.product_images || [];
        const primaryImage = productImages.find((img: any) => img.is_primary) || productImages[0];
        
        return {
          id: review.id,
          product_id: review.product_id,
          product_name: products?.name || '',
          product_image: primaryImage?.image || null,
          user_id: users?.id || '',
          user_name: `${users?.first_name || ''} ${users?.last_name || ''}`.trim() || 'Usuário',
          rating: review.rating,
          quality_rating: review.quality_rating ?? null,
          fit_rating: review.fit_rating ?? null,
          satisfaction_rating: review.satisfaction_rating ?? null,
          content: review.content,
          review_media: review.review_media ?? [],
          is_verified_purchase: review.is_verified_purchase,
          created_at: review.created_at,
        };
      });

      console.log(`✅ ${storeReviews.length} avaliações encontradas para a loja`);
      return storeReviews;
    },
    enabled: !!sellerId,
    staleTime: 5 * 60 * 1000, // 5 minutos
    gcTime: 30 * 60 * 1000, // 30 minutos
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
