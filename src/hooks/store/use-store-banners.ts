import { useQuery } from '@tanstack/react-query';
import { supabase } from '@lib/supabase';
import { getSellerIdsWithActiveProducts } from '@utils/seller-active-stores';

export interface StoreBannerItem {
  imageUrl: string;
  storeId: string;
  storeSlug: string | null;
  brandName: string;
  profileImage: string | null;
}

function shuffleArray<T>(arr: T[]): T[] {
  const result = [...arr];
  for (let i = result.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [result[i], result[j]] = [result[j], result[i]];
  }
  return result;
}

export function useStoreBanners() {
  const { data: banners = [], isLoading } = useQuery({
    queryKey: ['store-banners'],
    queryFn: async (): Promise<StoreBannerItem[]> => {
      const sellerIds = await getSellerIdsWithActiveProducts();
      if (sellerIds.length === 0) return [];

      const { data, error } = await supabase
        .from('seller_profiles')
        .select('id, slug, brand_name, profile_image, cover_image')
        .eq('is_active', true)
        .eq('is_accepting_orders', true)
        .eq('hidden_from_homepage', false)
        .in('id', sellerIds)
        .not('cover_image', 'is', null);

      if (error || !data) return [];

      const items: StoreBannerItem[] = (data as Array<{
        id: string;
        slug: string | null;
        brand_name: string | null;
        profile_image: string | null;
        cover_image: string;
      }>)
        .filter((s) => s.cover_image)
        .map((s) => ({
          imageUrl: s.cover_image,
          storeId: s.id,
          storeSlug: s.slug ?? null,
          brandName: s.brand_name ?? 'Loja',
          profileImage: s.profile_image,
        }));

      return shuffleArray(items);
    },
    staleTime: 5 * 60 * 1000,
    gcTime: 15 * 60 * 1000,
    refetchOnWindowFocus: false,
  });

  return { banners, isLoading };
}
