import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@lib/supabase';

export interface AdminProduct {
  id: string;
  name: string;
  slug: string | null;
  short_id: string | null;
  genders: string[] | null;
  primary_gender: string | null;
  price: number;
  sale_price: number | null;
  status: string;
  created_at: string;
  seller_id: string | null;
  seller_store?: { brand_name: string | null } | null;
  categories?: { slug: string | null; gender?: string | null } | null;
  subcategories?: { slug: string | null } | null;
}

export interface AdminProductsFilters {
  status?: string;
  search?: string;
  seller_id?: string;
  dateFrom?: string;
  dateTo?: string;
}

export interface AdminProductsPagination {
  page: number;
  pageSize: number;
}

/**
 * Lista todos os produtos da plataforma para o admin com paginação server-side.
 */
export function useAdminAllProducts(
  filters: AdminProductsFilters = {},
  pagination: AdminProductsPagination = { page: 1, pageSize: 20 }
) {
  const queryClient = useQueryClient();

  const countQuery = useQuery({
    queryKey: ['admin', 'products-count', filters],
    queryFn: async (): Promise<number> => {
      let q = supabase
        .from('products')
        .select('id', { count: 'exact', head: true });

      if (filters.status) q = q.eq('status', filters.status);
      if (filters.seller_id) q = q.eq('seller_id', filters.seller_id);
      if (filters.search?.trim()) q = q.ilike('name', `%${filters.search.trim()}%`);
      if (filters.dateFrom) q = q.gte('created_at', `${filters.dateFrom}T00:00:00`);
      if (filters.dateTo) q = q.lte('created_at', `${filters.dateTo}T23:59:59`);

      const { count, error } = await q;
      if (error) throw error;
      return count ?? 0;
    },
    staleTime: 60 * 1000,
  });

  const query = useQuery({
    queryKey: ['admin', 'all-products', filters, pagination],
    queryFn: async (): Promise<AdminProduct[]> => {
      const from = (pagination.page - 1) * pagination.pageSize;
      const to = from + pagination.pageSize - 1;

      let q = supabase
        .from('products')
        .select('id, name, slug, short_id, genders, primary_gender, price, sale_price, status, created_at, seller_id, categories:category_id(slug, gender), subcategories:product_subcategories!subcategory_id(slug)')
        .order('created_at', { ascending: false })
        .range(from, to);

      if (filters.status) q = q.eq('status', filters.status);
      if (filters.seller_id) q = q.eq('seller_id', filters.seller_id);
      if (filters.search?.trim()) q = q.ilike('name', `%${filters.search.trim()}%`);
      if (filters.dateFrom) q = q.gte('created_at', `${filters.dateFrom}T00:00:00`);
      if (filters.dateTo) q = q.lte('created_at', `${filters.dateTo}T23:59:59`);

      const { data: products, error } = await q;
      if (error) throw error;

      const list = (products ?? []) as unknown as Omit<AdminProduct, 'seller_store'>[];

      const sellerIds = [...new Set(list.map(p => p.seller_id).filter(Boolean))] as string[];
      const storeMap: Record<string, string | null> = {};

      if (sellerIds.length > 0) {
        const { data: stores } = await supabase
          .from('seller_profiles')
          .select('id, brand_name')
          .in('id', sellerIds);
        if (stores) {
          stores.forEach(s => {
            storeMap[s.id] = s.brand_name ?? null;
          });
        }
      }

      return list.map(p => ({
        ...p,
        seller_store: p.seller_id
          ? { brand_name: storeMap[p.seller_id] ?? null }
          : null,
      }));
    },
    staleTime: 60 * 1000,
  });

  const updateStatusMutation = useMutation({
    mutationFn: async ({ productId, status }: { productId: string; status: string }) => {
      const { error } = await supabase
        .from('products')
        .update({ status, updated_at: new Date().toISOString() })
        .eq('id', productId);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin', 'all-products'] });
      queryClient.invalidateQueries({ queryKey: ['admin', 'products-count'] });
    },
  });

  // Lista de vendedores para dropdown de filtro
  const sellersQuery = useQuery({
    queryKey: ['admin', 'sellers-list'],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('seller_profiles')
        .select('id, brand_name')
        .order('brand_name', { ascending: true });
      if (error) throw error;
      return (data ?? []).filter(s => s.brand_name);
    },
    staleTime: 5 * 60 * 1000,
  });

  const totalCount = countQuery.data ?? 0;
  const totalPages = Math.max(1, Math.ceil(totalCount / pagination.pageSize));

  return {
    products: query.data ?? [],
    totalCount,
    totalPages,
    isLoading: query.isLoading,
    error: query.error,
    refetch: () => {
      query.refetch();
      countQuery.refetch();
    },
    updateStatus: updateStatusMutation.mutateAsync,
    isUpdatingStatus: updateStatusMutation.isPending,
    sellers: sellersQuery.data ?? [],
  };
}
