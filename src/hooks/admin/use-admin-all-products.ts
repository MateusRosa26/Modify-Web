import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@lib/supabase';

export interface AdminProduct {
  id: string;
  name: string;
  slug: string | null;
  price: number;
  sale_price: number | null;
  status: string;
  created_at: string;
  seller_id: string | null;
  seller_store?: { brand_name: string | null } | null;
}

export interface AdminProductsFilters {
  status?: string;
  search?: string;
  seller_id?: string;
}

/**
 * Lista todos os produtos da plataforma para o admin.
 * Requer user_type = 'ADMIN' (RLS deve permitir SELECT em products e seller_profiles).
 */
export function useAdminAllProducts(filters: AdminProductsFilters = {}) {
  const queryClient = useQueryClient();

  const query = useQuery({
    queryKey: ['admin', 'all-products', filters],
    queryFn: async (): Promise<AdminProduct[]> => {
      let q = supabase
        .from('products')
        .select('id, name, slug, price, sale_price, status, created_at, seller_id')
        .order('created_at', { ascending: false });

      if (filters.status) {
        q = q.eq('status', filters.status);
      }
      if (filters.seller_id) {
        q = q.eq('seller_id', filters.seller_id);
      }
      if (filters.search?.trim()) {
        q = q.ilike('name', `%${filters.search.trim()}%`);
      }

      const { data: products, error } = await q;

      if (error) throw error;
      const list = (products ?? []) as Omit<AdminProduct, 'seller_store'>[];

      const sellerIds = [...new Set(list.map((p) => p.seller_id).filter(Boolean))] as string[];
      const storeMap: Record<string, string | null> = {};

      if (sellerIds.length > 0) {
        const { data: stores } = await supabase
          .from('seller_profiles')
          .select('id, brand_name')
          .in('id', sellerIds);
        if (stores) {
          stores.forEach((s) => {
            storeMap[s.id] = s.brand_name ?? null;
          });
        }
      }

      return list.map((p) => ({
        ...p,
        seller_store: p.seller_id
          ? { brand_name: storeMap[p.seller_id] ?? null }
          : null,
      }));
    },
    staleTime: 60 * 1000,
  });

  const updateStatusMutation = useMutation({
    mutationFn: async ({
      productId,
      status,
    }: {
      productId: string;
      status: string;
    }) => {
      const { error } = await supabase
        .from('products')
        .update({ status, updated_at: new Date().toISOString() })
        .eq('id', productId);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin', 'all-products'] });
    },
  });

  return {
    products: query.data ?? [],
    isLoading: query.isLoading,
    error: query.error,
    refetch: query.refetch,
    updateStatus: updateStatusMutation.mutateAsync,
    isUpdatingStatus: updateStatusMutation.isPending,
  };
}
