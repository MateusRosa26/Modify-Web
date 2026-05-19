import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@lib/supabase';

export interface AdminSeller {
  id: string;
  user_id: string;
  brand_name: string | null;
  bio: string | null;
  profile_image: string | null;
  average_rating: number | null;
  total_reviews: number;
  total_orders: number;
  completed_orders: number;
  is_verified: boolean;
  is_active: boolean;
  is_accepting_orders: boolean;
  created_at: string;
  active_products_count: number;
  platform_fee_percent: number;
  approval_status: 'pending' | 'approved' | 'rejected';
  approved_at: string | null;
  rejected_at: string | null;
  reviewed_by: string | null;
  rejection_reason: string | null;
}

export type AdminSellerApprovalTab = 'pending' | 'approved' | 'rejected';

export interface AdminSellersFilters {
  status?: string;
  search?: string;
  approvalStatus?: AdminSellerApprovalTab;
}

export interface AdminSellersPagination {
  page: number;
  pageSize: number;
}

/**
 * Lista todos os vendedores da plataforma para o admin com paginação server-side.
 */
export function useAdminSellers(
  filters: AdminSellersFilters = {},
  pagination: AdminSellersPagination = { page: 1, pageSize: 20 }
) {
  const queryClient = useQueryClient();

  const countQuery = useQuery({
    queryKey: ['admin', 'sellers-count', filters],
    queryFn: async (): Promise<number> => {
      let q = supabase
        .from('seller_profiles')
        .select('id', { count: 'exact', head: true });

      if (filters.approvalStatus) q = q.eq('approval_status', filters.approvalStatus);
      if (filters.status === 'active') q = q.eq('is_active', true);
      if (filters.status === 'inactive') q = q.eq('is_active', false);
      if (filters.search?.trim()) q = q.ilike('brand_name', `%${filters.search.trim()}%`);

      const { count, error } = await q;
      if (error) throw error;
      return count ?? 0;
    },
    staleTime: 60 * 1000,
  });

  // Contagem de pendentes (sempre visível, para badge na aba)
  const pendingCountQuery = useQuery({
    queryKey: ['admin', 'sellers-pending-count'],
    queryFn: async (): Promise<number> => {
      const { count, error } = await supabase
        .from('seller_profiles')
        .select('id', { count: 'exact', head: true })
        .eq('approval_status', 'pending');
      if (error) throw error;
      return count ?? 0;
    },
    staleTime: 30 * 1000,
  });

  const query = useQuery({
    queryKey: ['admin', 'all-sellers', filters, pagination],
    queryFn: async (): Promise<AdminSeller[]> => {
      const from = (pagination.page - 1) * pagination.pageSize;
      const to = from + pagination.pageSize - 1;

      let q = supabase
        .from('seller_profiles')
        .select('id, user_id, brand_name, bio, profile_image, average_rating, total_reviews, total_orders, completed_orders, is_verified, is_active, is_accepting_orders, created_at, platform_fee_percent, approval_status, approved_at, rejected_at, reviewed_by, rejection_reason')
        .order('created_at', { ascending: false })
        .range(from, to);

      if (filters.approvalStatus) q = q.eq('approval_status', filters.approvalStatus);
      if (filters.status === 'active') q = q.eq('is_active', true);
      if (filters.status === 'inactive') q = q.eq('is_active', false);
      if (filters.search?.trim()) q = q.ilike('brand_name', `%${filters.search.trim()}%`);

      const { data: sellers, error } = await q;
      if (error) throw error;

      const list = (sellers ?? []) as Omit<AdminSeller, 'active_products_count'>[];

      // Batch lookup: count active products per seller (NOT N+1)
      const sellerIds = list.map(s => s.id);
      const productCountMap: Record<string, number> = {};

      if (sellerIds.length > 0) {
        const { data: products } = await supabase
          .from('products')
          .select('seller_id')
          .eq('status', 'ACTIVE')
          .in('seller_id', sellerIds);

        if (products) {
          products.forEach(p => {
            if (p.seller_id) {
              productCountMap[p.seller_id] = (productCountMap[p.seller_id] ?? 0) + 1;
            }
          });
        }
      }

      return list.map(s => ({
        ...s,
        active_products_count: productCountMap[s.id] ?? 0,
      }));
    },
    staleTime: 60 * 1000,
  });

  const toggleActiveMutation = useMutation({
    mutationFn: async ({ sellerId, isActive }: { sellerId: string; isActive: boolean }) => {
      const { error } = await supabase
        .from('seller_profiles')
        .update({ is_active: isActive })
        .eq('id', sellerId);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin', 'all-sellers'] });
      queryClient.invalidateQueries({ queryKey: ['admin', 'sellers-count'] });
    },
  });

  const updateFeeMutation = useMutation({
    mutationFn: async ({ sellerId, feePercent }: { sellerId: string; feePercent: number }) => {
      if (feePercent < 0 || feePercent > 100) throw new Error('Taxa deve estar entre 0 e 100%');
      const { error } = await supabase
        .from('seller_profiles')
        .update({ platform_fee_percent: feePercent })
        .eq('id', sellerId);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin', 'all-sellers'] });
    },
  });

  const approveSellerMutation = useMutation({
    mutationFn: async (sellerId: string) => {
      const { data: user } = await supabase.auth.getUser();
      const { error } = await supabase
        .from('seller_profiles')
        .update({ approval_status: 'approved', reviewed_by: user.user?.id ?? null })
        .eq('id', sellerId);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin', 'all-sellers'] });
      queryClient.invalidateQueries({ queryKey: ['admin', 'sellers-count'] });
      queryClient.invalidateQueries({ queryKey: ['admin', 'sellers-pending-count'] });
    },
  });

  const rejectSellerMutation = useMutation({
    mutationFn: async ({ sellerId, reason }: { sellerId: string; reason: string }) => {
      const { data: user } = await supabase.auth.getUser();
      const { error } = await supabase
        .from('seller_profiles')
        .update({
          approval_status: 'rejected',
          rejection_reason: reason,
          reviewed_by: user.user?.id ?? null,
        })
        .eq('id', sellerId);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin', 'all-sellers'] });
      queryClient.invalidateQueries({ queryKey: ['admin', 'sellers-count'] });
      queryClient.invalidateQueries({ queryKey: ['admin', 'sellers-pending-count'] });
    },
  });

  const reopenSellerMutation = useMutation({
    mutationFn: async (sellerId: string) => {
      const { error } = await supabase
        .from('seller_profiles')
        .update({ approval_status: 'pending' })
        .eq('id', sellerId);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin', 'all-sellers'] });
      queryClient.invalidateQueries({ queryKey: ['admin', 'sellers-count'] });
      queryClient.invalidateQueries({ queryKey: ['admin', 'sellers-pending-count'] });
    },
  });

  const totalCount = countQuery.data ?? 0;
  const totalPages = Math.max(1, Math.ceil(totalCount / pagination.pageSize));

  return {
    sellers: query.data ?? [],
    totalCount,
    totalPages,
    pendingCount: pendingCountQuery.data ?? 0,
    isLoading: query.isLoading,
    error: query.error,
    refetch: () => {
      query.refetch();
      countQuery.refetch();
      pendingCountQuery.refetch();
    },
    toggleActive: toggleActiveMutation.mutateAsync,
    isTogglingActive: toggleActiveMutation.isPending,
    updateFee: updateFeeMutation.mutateAsync,
    isUpdatingFee: updateFeeMutation.isPending,
    approveSeller: approveSellerMutation.mutateAsync,
    isApproving: approveSellerMutation.isPending,
    rejectSeller: rejectSellerMutation.mutateAsync,
    isRejecting: rejectSellerMutation.isPending,
    reopenSeller: reopenSellerMutation.mutateAsync,
    isReopening: reopenSellerMutation.isPending,
  };
}
