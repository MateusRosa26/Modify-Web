import { useQuery } from '@tanstack/react-query';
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

/**
 * Lista todas as vendas do site para o admin.
 * Requer user_type = 'ADMIN' (RLS permite SELECT em orders e order_items).
 */
export function useAdminAllSales() {
  const query = useQuery({
    queryKey: ['admin', 'all-sales'],
    queryFn: async (): Promise<AdminOrder[]> => {
      const { data: ordersData, error: ordersError } = await supabase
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
        .order('created_at', { ascending: false });

      if (ordersError) throw ordersError;
      const orders = (ordersData ?? []) as unknown as (AdminOrder & { items?: AdminOrderItem[] })[];

      const enriched: AdminOrder[] = await Promise.all(
        orders.map(async (order) => {
          let buyer: AdminOrder['buyer'] = null;
          if (order.user_id) {
            const { data: userData } = await supabase
              .from('users')
              .select('id, first_name, last_name, email')
              .eq('id', order.user_id)
              .maybeSingle();
            if (userData) {
              buyer = {
                id: userData.id,
                first_name: userData.first_name ?? '',
                last_name: userData.last_name ?? '',
                email: userData.email ?? '',
              };
            }
          }

          let seller_store: { brand_name: string } | null = null;
          const { data: storeData } = await supabase
            .from('seller_profiles')
            .select('brand_name')
            .eq('id', order.seller_id)
            .maybeSingle();
          if (storeData?.brand_name) seller_store = { brand_name: storeData.brand_name };

          return {
            ...order,
            items: order.items ?? [],
            buyer,
            seller_store,
          };
        })
      );

      return enriched;
    },
    staleTime: 60 * 1000,
  });

  return {
    orders: query.data ?? [],
    isLoading: query.isLoading,
    error: query.error,
    refetch: query.refetch,
  };
}
