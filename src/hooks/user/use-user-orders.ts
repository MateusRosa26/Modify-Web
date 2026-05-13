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
  coupon_code: string | null;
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
  seller?: {
    id: string;
    slug?: string | null;
    brand_name?: string | null;
    profile_image?: string | null;
  } | null;
  shipment?: {
    me_tracking_code: string | null;
    me_service_name: string | null;
    status: string | null;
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
          coupon_code,
          total_amount,
          payment_method,
          payment_status,
          order_date,
          customer_notes,
          seller_notes,
          billing_address_id,
          created_at,
          updated_at,
          seller:seller_profiles(
            id,
            slug,
            brand_name,
            profile_image
          ),
          shipment:order_shipments(
            me_tracking_code,
            me_service_name,
            status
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

      // Enriquecer pedidos com endereço de entrega
      const enrichedOrders = await Promise.all(
        (ordersData || []).map(async (order: any) => {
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

          // Último fallback: qualquer endereço ativo do usuário (ex.: pedidos antigos sem billing_address_id)
          if (!shippingAddress && order.user_id) {
            const { data: anyAddress, error: anyError } = await supabase
              .from("addresses")
              .select("id, street_address, number, address_line_2, neighborhood, city, state, postal_code, country, recipient_name")
              .eq("user_id", order.user_id)
              .eq("is_active", true)
              .order("is_default", { ascending: false })
              .order("created_at", { ascending: false })
              .limit(1)
              .maybeSingle();

            if (!anyError && anyAddress) {
              shippingAddress = anyAddress;
            }
          }

          // order_shipments retorna array; pegar o primeiro registro
          const shipmentRaw = order.shipment;
          const shipment = Array.isArray(shipmentRaw) ? shipmentRaw[0] ?? null : shipmentRaw ?? null;

          return {
            ...order,
            shipping_address: shippingAddress,
            shipment,
          };
        })
      );

      return enrichedOrders;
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

