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
    | "ESCROW"
    | "MERCADO_PAGO";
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
  billing_address_id: string | null;
  // Relacionamentos
  items: OrderItem[];
  // Informações do cliente (para envio e NF-e)
  customer?: {
    id: string;
    first_name: string;
    last_name: string;
    email: string;
    phone: string;
    cpf: string;
  } | null;
  // Endereço de entrega
  shipping_address?: {
    id: string;
    street_address: string;
    number: string | null;
    address_line_2: string | null;
    neighborhood: string | null;
    city: string;
    state: string;
    postal_code: string;
    country: string;
    recipient_name: string | null;
  } | null;
  // Etiqueta de frete comprada (após envio da NF-e)
  order_shipments?: {
    id: string;
    status: string;
    me_label_id: string | null;
    me_label_url: string | null;
    me_service_id: string | null;
    me_service_name: string | null;
    origin_postal_code: string | null;
  }[];
  has_label_purchased?: boolean;
  has_label_generated?: boolean;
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
  sku: string | null;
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
    images?: { id: string; image: string; is_primary: boolean }[];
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
          billing_address_id,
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
            sku,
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
              sale_price,
              images:product_images(id, image, is_primary)
            )
          ),
          order_shipments(id, status, me_label_id, me_label_url, me_service_id, me_service_name, origin_postal_code)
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

      // Enriquecer pedidos com informações do cliente e endereço
      const enrichedOrders = await Promise.all(
        (ordersData || []).map(async (order: any) => {
          // Buscar informações do cliente
          let customer = null;
          if (order.user_id) {
            const { data: userData, error: userError } = await supabase
              .from("users")
              .select("id, first_name, last_name, email, phone, cpf")
              .eq("id", order.user_id)
              .single();

            if (!userError && userData) {
              customer = {
                id: userData.id,
                first_name: userData.first_name || "",
                last_name: userData.last_name || "",
                email: userData.email || "",
                phone: userData.phone || "",
                cpf: userData.cpf || "",
              };
            }
          }

          // Buscar endereço de entrega
          // Primeiro tenta usar billing_address_id, depois busca endereço padrão do usuário
          let shippingAddress = null;
          
          if (order.billing_address_id) {
            const { data: addressData, error: addressError } = await supabase
              .from("addresses")
              .select("id, street_address, number, address_line_2, neighborhood, city, state, postal_code, country, recipient_name")
              .eq("id", order.billing_address_id)
              .maybeSingle();

            if (!addressError && addressData) {
              shippingAddress = addressData;
            }
          }

          // Se não encontrou pelo billing_address_id, busca endereço padrão do usuário
          if (!shippingAddress && order.user_id) {
            const { data: defaultAddress, error: defaultAddressError } = await supabase
              .from("addresses")
              .select("id, street_address, number, address_line_2, neighborhood, city, state, postal_code, country, recipient_name")
              .eq("user_id", order.user_id)
              .eq("is_default", true)
              .eq("is_active", true)
              .maybeSingle();

            if (!defaultAddressError && defaultAddress) {
              shippingAddress = defaultAddress;
            }
          }

          const shipments = order.order_shipments || [];
          const has_label_purchased = shipments.some(
            (s: { status: string; me_label_id: string | null; me_label_url: string | null }) =>
              s.status === "PURCHASED" || s.status === "POSTED" || s.me_label_id != null
          );
          const has_label_generated = shipments.some(
            (s: { status: string; me_label_id: string | null; me_label_url: string | null }) =>
              s.me_label_url != null
          );

          return {
            ...order,
            customer,
            shipping_address: shippingAddress,
            has_label_purchased,
            has_label_generated,
          };
        })
      );

      return enrichedOrders;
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
