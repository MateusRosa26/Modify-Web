import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@lib/supabase";
import { useAuthSupabase } from "@hooks/auth/use-auth-supabase";

export interface SellerOrder {
  id: string;
  order_number: string;
  user_id: string;
  seller_id: string;
  status:
    | "PENDING_PAYMENT"
    | "PAYMENT_CONFIRMED"
    | "IN_PRODUCTION"
    | "READY_TO_SHIP"
    | "SHIPPED"
    | "DELIVERED"
    | "COMPLETED"
    | "CANCELLED"
    | "REFUNDED"
    | "DISPUTED";
  order_type: "READY_TO_WEAR" | "MADE_TO_ORDER" | "CUSTOM_DESIGN" | "UPCYCLING";
  subtotal: number;
  shipping_cost: number;
  tax_amount: number;
  discount_amount: number;
  total_amount: number;
  payment_method:
    | "CREDIT_CARD"
    | "DEBIT_CARD"
    | "PIX"
    | "BANK_TRANSFER"
    | "ESCROW";
  payment_status:
    | "PENDING"
    | "PAID"
    | "FAILED"
    | "REFUNDED"
    | "PARTIALLY_REFUNDED";
  order_date: string | null;
  customer_notes: string | null;
  seller_notes: string | null;
  created_at: string;
  updated_at: string;
  // Relacionamentos
  items: OrderItem[];
}

export interface OrderItem {
  id: string;
  order_id: string;
  product_id: string;
  quantity: number;
  unit_price: number;
  total_price: number;
  selected_size: string | null;
  selected_color: string | null;
  selected_material: string | null;
  customization_details: any;
  item_status:
    | "PENDING"
    | "IN_PRODUCTION"
    | "COMPLETED"
    | "SHIPPED"
    | "DELIVERED"
    | "CANCELLED";
  customer_notes: string | null;
  seller_notes: string | null;
  created_at: string;
  updated_at: string;
  // Produto relacionado
  product: {
    id: string;
    name: string;
    slug: string;
    price: number;
    sale_price: number | null;
  };
}

export function useSellerOrders() {
  const { user } = useAuthSupabase();
  const queryClient = useQueryClient();

  const {
    data: orders,
    isLoading,
    error,
    refetch,
  } = useQuery({
    queryKey: ["seller-orders", user?.id],
    queryFn: async (): Promise<SellerOrder[]> => {
      if (!user?.id) {
        throw new Error("Usuário não autenticado");
      }

      // Buscar o seller_profile do usuário
      const { data: sellerProfile, error: sellerError } = await supabase
        .from("seller_profiles")
        .select("id")
        .eq("user_id", user.id)
        .single();

      if (sellerError) {
        console.error("Erro ao buscar designer profile:", sellerError);
        throw new Error("Erro ao buscar perfil do vendedor");
      }

      if (!sellerProfile) {
        throw new Error("Perfil de vendedor não encontrado");
      }

      // Buscar pedidos do vendedor com itens e produtos
      const { data: ordersData, error: ordersError } = await supabase
        .from("orders")
        .select(
          `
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
          customer_notes,
          seller_notes,
          created_at,
          updated_at,
          items:order_items(
            id,
            order_id,
            product_id,
            quantity,
            unit_price,
            total_price,
            selected_size,
            selected_color,
            selected_material,
            customization_details,
            item_status,
            customer_notes,
            seller_notes,
            created_at,
            updated_at,
            product:products(
              id,
              name,
              slug,
              price,
              sale_price
            )
          )
        `
        )
        .eq("seller_id", sellerProfile.id)
        .order("created_at", { ascending: false });

      if (ordersError) {
        console.error("Erro ao buscar pedidos:", ordersError);
        console.error("Detalhes do erro:", {
          message: ordersError.message,
          details: ordersError.details,
          hint: ordersError.hint,
          code: ordersError.code
        });
        throw new Error(`Erro ao buscar pedidos: ${ordersError.message || 'Erro desconhecido'}`);
      }

      return (ordersData as any) || [];
    },
    enabled: !!user?.id,
  });

  const updateOrderStatusMutation = useMutation({
    mutationFn: async ({
      orderId,
      status,
    }: {
      orderId: string;
      status: SellerOrder["status"];
    }) => {
      const { data: updatedOrder, error } = await supabase
        .from("orders")
        .update({ status })
        .eq("id", orderId)
        .select()
        .single();

      if (error) {
        console.error("Erro ao atualizar status do pedido:", error);
        throw new Error("Erro ao atualizar status do pedido");
      }

      return updatedOrder;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["seller-orders"] });
    },
  });

  const updateOrderItemStatusMutation = useMutation({
    mutationFn: async ({
      itemId,
      status,
    }: {
      itemId: string;
      status: OrderItem["item_status"];
    }) => {
      const { data: updatedItem, error } = await supabase
        .from("order_items")
        .update({ item_status: status })
        .eq("id", itemId)
        .select()
        .single();

      if (error) {
        console.error("Erro ao atualizar status do item:", error);
        throw new Error("Erro ao atualizar status do item");
      }

      return updatedItem;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["seller-orders"] });
    },
  });

  return {
    orders,
    isLoading,
    error,
    refetch,
    updateOrderStatus: updateOrderStatusMutation.mutate,
    updateOrderItemStatus: updateOrderItemStatusMutation.mutate,
    isUpdatingOrder: updateOrderStatusMutation.isPending,
    isUpdatingItem: updateOrderItemStatusMutation.isPending,
  };
}
