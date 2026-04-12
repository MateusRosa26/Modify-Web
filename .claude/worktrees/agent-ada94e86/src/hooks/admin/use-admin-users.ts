import { useQuery } from '@tanstack/react-query';
import { supabase } from '@lib/supabase';

export interface AdminUser {
  id: string;
  first_name: string | null;
  last_name: string | null;
  email: string;
  user_type: string;
  created_at: string;
  order_count: number;
  total_spent: number;
}

export interface AdminUsersFilters {
  user_type?: string;
  search?: string;
}

export interface AdminUsersPagination {
  page: number;
  pageSize: number;
}

/**
 * Lista todos os usuários da plataforma para o admin com paginação server-side.
 */
export function useAdminUsers(
  filters: AdminUsersFilters = {},
  pagination: AdminUsersPagination = { page: 1, pageSize: 20 }
) {
  const countQuery = useQuery({
    queryKey: ['admin', 'users-count', filters],
    queryFn: async (): Promise<number> => {
      let q = supabase
        .from('users')
        .select('id', { count: 'exact', head: true });

      if (filters.user_type) q = q.eq('user_type', filters.user_type);
      if (filters.search?.trim()) {
        const term = `%${filters.search.trim()}%`;
        q = q.or(`first_name.ilike.${term},last_name.ilike.${term},email.ilike.${term}`);
      }

      const { count, error } = await q;
      if (error) throw error;
      return count ?? 0;
    },
    staleTime: 60 * 1000,
  });

  const query = useQuery({
    queryKey: ['admin', 'all-users', filters, pagination],
    queryFn: async (): Promise<AdminUser[]> => {
      const from = (pagination.page - 1) * pagination.pageSize;
      const to = from + pagination.pageSize - 1;

      let q = supabase
        .from('users')
        .select('id, first_name, last_name, email, user_type, created_at')
        .order('created_at', { ascending: false })
        .range(from, to);

      if (filters.user_type) q = q.eq('user_type', filters.user_type);
      if (filters.search?.trim()) {
        const term = `%${filters.search.trim()}%`;
        q = q.or(`first_name.ilike.${term},last_name.ilike.${term},email.ilike.${term}`);
      }

      const { data: users, error } = await q;
      if (error) throw error;

      const list = (users ?? []) as Array<{
        id: string;
        first_name: string | null;
        last_name: string | null;
        email: string;
        user_type: string;
        created_at: string;
      }>;

      // Batch lookup de estatísticas de pedidos por usuário
      const userIds = list.map(u => u.id);
      const orderStatsMap: Record<string, { order_count: number; total_spent: number }> = {};

      if (userIds.length > 0) {
        const { data: orderStats } = await supabase
          .from('orders')
          .select('user_id, total_amount')
          .in('user_id', userIds);

        if (orderStats) {
          orderStats.forEach((o: { user_id: string; total_amount: number }) => {
            if (!orderStatsMap[o.user_id]) {
              orderStatsMap[o.user_id] = { order_count: 0, total_spent: 0 };
            }
            orderStatsMap[o.user_id].order_count += 1;
            orderStatsMap[o.user_id].total_spent += Number(o.total_amount);
          });
        }
      }

      return list.map(u => ({
        ...u,
        order_count: orderStatsMap[u.id]?.order_count ?? 0,
        total_spent: orderStatsMap[u.id]?.total_spent ?? 0,
      }));
    },
    staleTime: 60 * 1000,
  });

  const totalCount = countQuery.data ?? 0;
  const totalPages = Math.max(1, Math.ceil(totalCount / pagination.pageSize));

  return {
    users: query.data ?? [],
    totalCount,
    totalPages,
    isLoading: query.isLoading,
    error: query.error,
    refetch: () => {
      query.refetch();
      countQuery.refetch();
    },
  };
}
