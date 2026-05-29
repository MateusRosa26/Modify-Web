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
        .select('id, slug, brand_name, profile_image, cover_image, banner_2, banner_3')
        .eq('is_active', true)
        .eq('is_accepting_orders', true)
        .eq('hidden_from_homepage', false)
        .in('id', sellerIds)
        .or('cover_image.not.is.null,banner_2.not.is.null,banner_3.not.is.null');

      if (error || !data) return [];

      const items: StoreBannerItem[] = (data as Array<{
        id: string;
        slug: string | null;
        brand_name: string | null;
        profile_image: string | null;
        cover_image: string | null;
        banner_2: string | null;
        banner_3: string | null;
      }>)
        .map((s) => ({
          imageUrl: s.cover_image ?? s.banner_2 ?? s.banner_3 ?? '',
          storeId: s.id,
          storeSlug: s.slug ?? null,
          brandName: s.brand_name ?? 'Loja',
          profileImage: s.profile_image,
        }))
        .filter((item) => item.imageUrl);

      return shuffleArray(items);
    },
    staleTime: 5 * 60 * 1000,
    gcTime: 15 * 60 * 1000,
    refetchOnWindowFocus: false,
  });

  return { banners, isLoading };
}
