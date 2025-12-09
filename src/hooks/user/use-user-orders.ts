import { useQuery } from "@tanstack/react-query";
import { supabase } from "@lib/supabase";
import { useAuthSupabase } from "@hooks/auth/use-auth-supabase";

export interface UserOrder {
  id: string;
  order_number: string | null;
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
  seller?: {
    id: string;
    brand_name?: string | null;
    profile_image?: string | null;
  } | null;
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
    images?: {
      id: string;
      image: string;
      alt_text?: string | null;
      is_primary: boolean;
    }[];
  };
}

export function useUserOrders() {
  const { user } = useAuthSupabase();

  const {
    data: orders,
    isLoading,
    error,
    refetch,
  } = useQuery({
    queryKey: ["user-orders", user?.id],
    queryFn: async (): Promise<UserOrder[]> => {
      if (!user?.id) {
        throw new Error("Usuário não autenticado");
      }

      // Buscar pedidos do cliente com itens e produtos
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
          seller:seller_profiles(
            id,
            brand_name,
            profile_image
          ),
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
              sale_price,
              images:product_images(
                id,
                image,
                alt_text,
                is_primary
              )
            )
          )
        `
        )
        .eq("user_id", user.id)
        .order("created_at", { ascending: false });

      if (ordersError) {
        console.error("Erro ao buscar pedidos:", ordersError);
        throw new Error("Erro ao buscar pedidos");
      }

      return (ordersData as any) || [];
    },
    enabled: !!user?.id,
  });

  return {
    orders: orders || [],
    isLoading,
    error,
    refetch,
  };
}

