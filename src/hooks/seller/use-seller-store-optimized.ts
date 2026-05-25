import { useQuery } from "@tanstack/react-query";
import { supabase } from "@lib/supabase";

export interface OptimizedSeller {
  id: string;
  brand_name: string | null;
  bio: string | null;
  profile_image: string | null;
  average_rating: number;
  total_reviews: number;
  is_verified: boolean;
  is_active: boolean;
}

export interface OptimizedProduct {
  id: string;
  name: string;
  price: number;
  sale_price: number | null;
  slug: string | null;
  status: string;
  genders: string[] | null;
  primary_gender: string | null;
  category: {
    id: string;
    name: string;
  } | null;
  product_images: Array<{
    id: string;
    image: string;
    is_primary: boolean;
  }>;
}

export function useSellerStoreOptimized(sellerId: string) {
  const {
    data,
    isLoading,
    error,
    refetch,
  } = useQuery({
    queryKey: ["seller-store-optimized", sellerId],
    queryFn: async () => {
      console.log("🚀 Buscando dados otimizados da loja:", sellerId);

      // Buscar dados do vendedor e produtos em paralelo
      const [sellerResult, productsResult] = await Promise.all([
        // Dados do vendedor (apenas campos essenciais)
        supabase
          .from("seller_profiles")
          .select(`
            id,
            brand_name,
            bio,
            profile_image,
            average_rating,
            total_reviews,
            is_verified,
            is_active
          `)
          .eq("id", sellerId)
          .eq("is_active", true)
          .single(),

        // Produtos ativos (apenas campos essenciais)
        supabase
          .from("products")
          .select(`
            id,
            name,
            price,
            sale_price,
            slug,
            status,
            genders,
            primary_gender,
            category:categories(
              id,
              name
            ),
            product_images(
              id,
              image,
              is_primary
            )
          `)
          .eq("seller_id", sellerId)
          .eq("status", "ACTIVE")
          .order("created_at", { ascending: false })
          .limit(20) // Limitar para performance
      ]);

      if (sellerResult.error) {
        console.error("❌ Erro ao buscar vendedor:", sellerResult.error);
        throw new Error("Erro ao buscar dados do vendedor");
      }

      if (productsResult.error) {
        console.error("❌ Erro ao buscar produtos:", productsResult.error);
        throw new Error("Erro ao buscar produtos");
      }

      if (!sellerResult.data) {
        throw new Error("Vendedor não encontrado");
      }

      console.log(`✅ Dados otimizados carregados: ${productsResult.data?.length || 0} produtos`);

      return {
        seller: sellerResult.data as OptimizedSeller,
        products: (productsResult.data || []) as unknown as OptimizedProduct[],
      };
    },
    enabled: !!sellerId,
    staleTime: 10 * 60 * 1000, // 10 minutos - cache mais longo
    gcTime: 30 * 60 * 1000, // 30 minutos
    refetchOnWindowFocus: false,
    refetchOnMount: false,
  });

  return {
    seller: data?.seller,
    products: data?.products || [],
    isLoading,
    error,
    refetch,
  };
}

