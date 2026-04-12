import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@lib/supabase';

export interface AdminOrderItem {
  id: string;
  order_id: string;
  product_id: string;
  quantity: number;
  unit_price: number;
  total_price: number;
  selected_size: string | null;
  selected_color: string | null;
  product?: { id: string; name: string; slug: string; price: number; sale_price: number | null };
}

export interface AdminOrder {
  id: string;
  order_number: string | null;
  user_id: string;
  seller_id: string;
  status: string;
  order_type: string | null;
  subtotal: number;
  shipping_cost: number | null;
  tax_amount: number | null;
  discount_amount: number | null;
  total_amount: number;
  payment_method: string;
  payment_status: string;
  order_date: string | null;
  created_at: string;
  updated_at: string;
  mp_payment_id: string | null;
  items?: AdminOrderItem[];
  buyer?: { id: string; first_name: string; last_name: string; email: string } | null;
  seller_store?: { brand_name: string } | null;
}

export interface AdminSalesFilters {
  status?: string;
  paymentStatus?: string;
  sellerId?: string;
  search?: string;
  dateFrom?: string;
  dateTo?: string;
}

export interface AdminSalesPagination {
  page: number;
  pageSize: number;
}

/**
 * Lista vendas do site para o admin com paginação server-side e filtros.
 * Batch lookup para buyers/sellers (elimina N+1).
 */
const ALL_SALES_KEY = ['admin', 'all-sales'];
const SALES_COUNT_KEY = ['admin', 'sales-count'];

export function useAdminAllSales(
  filters: AdminSalesFilters = {},
  pagination: AdminSalesPagination = { page: 1, pageSize: 20 }
) {
  const countQuery = useQuery({
    queryKey: ['admin', 'sales-count', filters],
    queryFn: async (): Promise<number> => {
      let q = supabase
        .from('orders')
        .select('id', { count: 'exact', head: true });

      if (filters.status) q = q.eq('status', filters.status);
      if (filters.paymentStatus) q = q.eq('payment_status', filters.paymentStatus);
      if (filters.sellerId) q = q.eq('seller_id', filters.sellerId);
      if (filters.dateFrom) q = q.gte('created_at', `${filters.dateFrom}T00:00:00`);
      if (filters.dateTo) q = q.lte('created_at', `${filters.dateTo}T23:59:59`);

      const { count, error } = await q;
      if (error) throw error;
      return count ?? 0;
    },
    staleTime: 60 * 1000,
  });

  const query = useQuery({
    queryKey: ['admin', 'all-sales', filters, pagination],
    queryFn: async (): Promise<AdminOrder[]> => {
      const from = (pagination.page - 1) * pagination.pageSize;
      const to = from + pagination.pageSize - 1;

      let q = supabase
        .from('orders')
        .select(`
          id,
          order_number,
          user_id,
          seller_id,
          status,
          order_type,
          subtotal,
          shipping_cost,
          tax_amount,
          discount_amount,
          total_amount,
          payment_method,
          payment_status,
          order_date,
          created_at,
          updated_at,
          mp_payment_id,
          items:order_items(
            id,
            order_id,
            product_id,
            quantity,
            unit_price,
            total_price,
            selected_size,
            selected_color,
            product:products(id, name, slug, price, sale_price)
          )
        `)
        .order('created_at', { ascending: false })
        .range(from, to);

      if (filters.status) q = q.eq('status', filters.status);
      if (filters.paymentStatus) q = q.eq('payment_status', filters.paymentStatus);
      if (filters.sellerId) q = q.eq('seller_id', filters.sellerId);
      if (filters.dateFrom) q = q.gte('created_at', `${filters.dateFrom}T00:00:00`);
      if (filters.dateTo) q = q.lte('created_at', `${filters.dateTo}T23:59:59`);

      const { data: ordersData, error: ordersError } = await q;
      if (ordersError) throw ordersError;

      const orders = (ordersData ?? []) as unknown as (AdminOrder & { items?: AdminOrderItem[] })[];

      // Batch lookup: buyers
      const userIds = [...new Set(orders.map(o => o.user_id).filter(Boolean))];
      const buyerMap: Record<string, AdminOrder['buyer']> = {};
      if (userIds.length > 0) {
        const { data: usersData } = await supabase
          .from('users')
          .select('id, first_name, last_name, email')
          .in('id', userIds);
        if (usersData) {
          usersData.forEach(u => {
            buyerMap[u.id] = {
              id: u.id,
              first_name: u.first_name ?? '',
              last_name: u.last_name ?? '',
              email: u.email ?? '',
            };
          });
        }
      }

      // Batch lookup: sellers
      const sellerIds = [...new Set(orders.map(o => o.seller_id).filter(Boolean))];
      const sellerMap: Record<string, string> = {};
      if (sellerIds.length > 0) {
        const { data: sellersData } = await supabase
          .from('seller_profiles')
          .select('id, brand_name')
          .in('id', sellerIds);
        if (sellersData) {
          sellersData.forEach(s => {
            if (s.brand_name) sellerMap[s.id] = s.brand_name;
          });
        }
      }

      let enriched: AdminOrder[] = orders.map(order => ({
        ...order,
        items: order.items ?? [],
        buyer: buyerMap[order.user_id] ?? null,
        seller_store: sellerMap[order.seller_id]
          ? { brand_name: sellerMap[order.seller_id] }
          : null,
      }));

      // Filtro client-side por nome/email do comprador
      if (filters.search?.trim()) {
        const term = filters.search.trim().toLowerCase();
        enriched = enriched.filter(o => {
          if (!o.buyer) return false;
          const fullName = `${o.buyer.first_name} ${o.buyer.last_name}`.toLowerCase();
          return fullName.includes(term) || o.buyer.email.toLowerCase().includes(term);
        });
      }

      return enriched;
    },
    staleTime: 30 * 1000,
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

  const queryClient = useQueryClient();

  // Mutation: alterar status do pedido (override admin)
  const updateOrderStatusMutation = useMutation({
    mutationFn: async ({ orderId, status }: { orderId: string; status: string }) => {
      const { error } = await supabase
        .from('orders')
        .update({ status, updated_at: new Date().toISOString() })
        .eq('id', orderId);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ALL_SALES_KEY });
      queryClient.invalidateQueries({ queryKey: SALES_COUNT_KEY });
    },
  });

  const totalCount = countQuery.data ?? 0;
  const totalPages = Math.max(1, Math.ceil(totalCount / pagination.pageSize));

  return {
    orders: query.data ?? [],
    totalCount,
    totalPages,
    isLoading: query.isLoading,
    error: query.error,
    refetch: () => {
      query.refetch();
      countQuery.refetch();
    },
    sellers: sellersQuery.data ?? [],
    updateOrderStatus: updateOrderStatusMutation.mutateAsync,
    isUpdatingStatus: updateOrderStatusMutation.isPending,
  };
}
