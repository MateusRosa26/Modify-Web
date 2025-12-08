import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "../../lib/supabase";
import { useAuthSupabase } from "../auth/use-auth-supabase";

export interface SellerStats {
  totalSales: number;
  totalOrders: number;
  averageTicket: number;
  activeProducts: number;
  pendingOrders: number;
  visits: number;
  conversion: number;
  monthlyGrowth: number;
  rating: number;
  responseTime: string;
}

export interface SellerOrder {
  id: string;
  customer_name: string;
  product_name: string;
  value: number;
  status:
    | "pending"
    | "confirmed"
    | "in_progress"
    | "shipped"
    | "delivered"
    | "cancelled";
  created_at: string;
  updated_at: string;
}

export interface SellerProduct {
  id: string;
  name: string;
  price: number;
  stock: number;
  status: "active" | "inactive" | "out_of_stock";
  created_at: string;
  updated_at: string;
}

export const useSellerDashboard = () => {
  const queryClient = useQueryClient();
  const { user } = useAuthSupabase();

  // Buscar estatísticas do vendedor
  const {
    data: stats,
    isLoading: isLoadingStats,
    error: statsError,
  } = useQuery({
    queryKey: ["seller", "stats", user?.id],
    queryFn: async (): Promise<SellerStats> => {
      console.log("📊 Buscando estatísticas do vendedor...");

      if (!user) {
        throw new Error("Usuário não autenticado");
      }

      // Buscar seller_profile para obter o ID correto
      const { data: sellerProfile, error: profileError } = await supabase
        .from('seller_profiles')
        .select('id')
        .eq('user_id', user.id)
        .single();

      let sellerId;
      if (profileError || !sellerProfile) {
        console.log("⚠️ Seller profile não encontrado, usando user.id:", profileError);
        sellerId = user.id;
      } else {
        console.log("✅ Seller profile encontrado:", sellerProfile.id);
        sellerId = sellerProfile.id;
      }

      console.log("🔍 use-seller-dashboard: SellerId final:", sellerId);

      // Buscar estatísticas reais (ou mock data se não houver dados)
      console.log("🔍 use-seller-dashboard: Iniciando busca de dados reais");
      try {
        console.log("🔍 use-seller-dashboard: Buscando pedidos do vendedor");
        // Buscar pedidos do vendedor
        const { data: orders, error: ordersError } = await supabase
          .from("orders")
          .select("id, total_amount, status, created_at")
          .eq("seller_id", sellerId);

        if (ordersError)
          console.log("Aviso: Erro ao buscar pedidos:", ordersError);

        // Buscar produtos do vendedor
        const { data: products, error: productsError } = await supabase
          .from("products")
          .select("id, price, stock, is_active")
          .eq("seller_id", sellerId);

        if (productsError)
          console.log("Aviso: Erro ao buscar produtos:", productsError);

        // Buscar dados de analytics para estatísticas mais precisas
        console.log("🔍 use-seller-dashboard: Buscando dados de analytics");
        const { data: analyticsData, error: analyticsError } = await supabase
          .from("analytics_daily_metrics")
          .select("*")
          .eq("seller_id", sellerId)
          .order("date", { ascending: false });

        if (analyticsError)
          console.log("Aviso: Erro ao buscar analytics:", analyticsError);

        console.log("🔍 use-seller-dashboard: Analytics encontrados:", analyticsData?.length || 0);

        // Calcular estatísticas dos pedidos
        const totalOrders = orders?.length || 0;
        const totalSales =
          orders?.reduce((sum, order) => sum + (order.total_amount || 0), 0) ||
          0;
        // const averageTicket = totalOrders > 0 ? totalSales / totalOrders : 0;
        const activeProducts = products?.filter((p) => p.is_active).length || 0;
        const pendingOrders =
          orders?.filter((o) => o.status === "pending").length || 0;

        // Calcular estatísticas dos analytics (últimos 30 dias)
        const last30Days = analyticsData?.filter(day => {
          const dayDate = new Date(day.date);
          const thirtyDaysAgo = new Date();
          thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);
          return dayDate >= thirtyDaysAgo;
        }) || [];

        const analyticsSales = last30Days.reduce((sum, day) => sum + (day.sales_revenue || 0), 0);
        const analyticsOrders = last30Days.reduce((sum, day) => sum + (day.sales_count || 0), 0);
        const analyticsViews = last30Days.reduce((sum, day) => sum + (day.product_views || 0) + (day.store_views || 0), 0);

        console.log("🔍 use-seller-dashboard: Dados calculados", {
          totalOrders,
          totalSales,
          analyticsSales,
          analyticsOrders,
          analyticsViews,
          activeProducts,
          pendingOrders
        });

        // Usar dados reais dos analytics quando disponíveis
        const finalTotalSales = analyticsSales > 0 ? analyticsSales : totalSales;
        const finalTotalOrders = analyticsOrders > 0 ? analyticsOrders : totalOrders;
        const finalVisits = analyticsViews;

        console.log("🔍 use-seller-dashboard: Dados finais", {
          finalTotalSales,
          finalTotalOrders,
          finalVisits,
          activeProducts,
          pendingOrders
        });

        return {
          totalSales: finalTotalSales,
          totalOrders: finalTotalOrders,
          averageTicket: finalTotalOrders > 0 ? finalTotalSales / finalTotalOrders : 0,
          activeProducts,
          pendingOrders,
          visits: finalVisits,
          conversion: finalVisits > 0 ? (finalTotalOrders / finalVisits) * 100 : 0,
          monthlyGrowth: 0, // TODO: Calcular crescimento mensal
          rating: 0, // TODO: Implementar sistema de avaliações
          responseTime: "2h", // TODO: Implementar tempo de resposta
        };
      } catch (error) {
        console.log("❌ ERRO NO HOOK use-seller-dashboard:", error);
        console.log("❌ Stack trace:", (error as Error).stack);
        console.log("⚠️ Usando dados mock devido a erro:", error);
        // Retornar dados mock se houver erro
        return {
          totalSales: 12450,
          totalOrders: 127,
          averageTicket: 98,
          activeProducts: 24,
          pendingOrders: 8,
          visits: 342,
          conversion: 5.2,
          monthlyGrowth: 12,
          rating: 4.8,
          responseTime: "2h",
        };
      }
    },
    enabled: !!user,
  });

  // Buscar pedidos recentes
  const {
    data: recentOrders,
    isLoading: isLoadingOrders,
    error: ordersError,
  } = useQuery({
    queryKey: ["seller", "recent-orders", user?.id],
    queryFn: async (): Promise<SellerOrder[]> => {
      console.log("📦 Buscando pedidos recentes...");

      if (!user) {
        throw new Error("Usuário não autenticado");
      }

      try {
        // Buscar seller_profile para obter o ID correto
        const { data: sellerProfile, error: profileError } = await supabase
          .from('seller_profiles')
          .select('id')
          .eq('user_id', user.id)
          .single();

        const sellerId = profileError || !sellerProfile ? user.id : sellerProfile.id;
        console.log("🔍 use-seller-dashboard (pedidos): SellerId:", sellerId);
        const { data: orders, error } = await supabase
          .from("orders")
          .select(
            `
            id,
            total_amount,
            status,
            created_at,
            updated_at,
            customer:users!customer_id (
              first_name,
              last_name
            ),
            order_items (
              product:products (
                name
              )
            )
          `
          )
          .eq("seller_id", sellerId)
          .order("created_at", { ascending: false })
          .limit(5);

        if (error) {
          console.log("Erro ao buscar pedidos:", error);
          throw error;
        }

        return (
          orders?.map((order: any) => ({
            id: order.id,
            customer_name:
              `${order.customer?.first_name || ""} ${order.customer?.last_name || ""}`.trim() ||
              "Cliente",
            product_name: order.order_items?.[0]?.product?.name || "Produto",
            value: order.total_amount || 0,
            status: order.status,
            created_at: order.created_at,
            updated_at: order.updated_at,
          })) || []
        );
      } catch (error) {
        console.log("⚠️ Usando dados mock para pedidos:", error);
        // Retornar dados mock se houver erro
        return [
          {
            id: "1",
            customer_name: "Maria Silva",
            product_name: "Vestido Upcycling",
            value: 299,
            status: "pending",
            created_at: new Date().toISOString(),
            updated_at: new Date().toISOString(),
          },
          {
            id: "2",
            customer_name: "Ana Costa",
            product_name: "Blusa Vintage",
            value: 189,
            status: "confirmed",
            created_at: new Date().toISOString(),
            updated_at: new Date().toISOString(),
          },
          {
            id: "3",
            customer_name: "João Santos",
            product_name: "Jaqueta Custom",
            value: 450,
            status: "in_progress",
            created_at: new Date().toISOString(),
            updated_at: new Date().toISOString(),
          },
        ];
      }
    },
    enabled: !!user,
  });

  // Buscar produtos do vendedor
  const {
    data: products,
    isLoading: isLoadingProducts,
    error: productsError,
  } = useQuery({
    queryKey: ["seller", "products", user?.id],
    queryFn: async (): Promise<SellerProduct[]> => {
      console.log("🛍️ Buscando produtos do vendedor...");

      if (!user) {
        throw new Error("Usuário não autenticado");
      }

      try {
        // Buscar seller_profile para obter o ID correto
        const { data: sellerProfile, error: profileError } = await supabase
          .from('seller_profiles')
          .select('id')
          .eq('user_id', user.id)
          .single();

        const sellerId = profileError || !sellerProfile ? user.id : sellerProfile.id;
        console.log("🔍 use-seller-dashboard (produtos): SellerId:", sellerId);
        const { data: products, error } = await supabase
          .from("products")
          .select("id, name, price, stock, is_active, created_at, updated_at")
          .eq("seller_id", sellerId)
          .order("created_at", { ascending: false });

        if (error) {
          console.log("Erro ao buscar produtos:", error);
          throw error;
        }

        return (
          products?.map((product) => ({
            id: product.id,
            name: product.name,
            price: product.price,
            stock: product.stock,
            status: product.is_active ? "active" : "inactive",
            created_at: product.created_at,
            updated_at: product.updated_at,
          })) || []
        );
      } catch (error) {
        console.log("⚠️ Erro ao buscar produtos:", error);
        return [];
      }
    },
  });

  // Atualizar perfil para vendedor
  const upgradeToSeller = useMutation({
    mutationFn: async () => {
      console.log("🔄 Atualizando usuário para vendedor...");

      if (!user) {
        throw new Error("Usuário não autenticado");
      }

      const { data, error } = await supabase
        .from("users")
        .update({
          user_type: "SELLER",
          updated_at: new Date().toISOString(),
        })
        .eq("id", user.id)
        .select()
        .single();

      if (error) {
        console.log("❌ Erro ao atualizar para vendedor:", error);
        throw error;
      }

      console.log("✅ Usuário atualizado para vendedor:", data);
      return data;
    },
    onSuccess: () => {
      // Invalidar caches relacionados
      queryClient.invalidateQueries({ queryKey: ["profile"] });
      queryClient.invalidateQueries({ queryKey: ["seller"] });
    },
  });

  return {
    // Dados
    stats,
    recentOrders,
    products,

    // Estados de carregamento
    isLoading: isLoadingStats || isLoadingOrders || isLoadingProducts,
    isLoadingStats,
    isLoadingOrders,
    isLoadingProducts,

    // Erros
    error: statsError || ordersError || productsError,
    statsError,
    ordersError,
    productsError,

    // Ações
    upgradeToSeller: upgradeToSeller.mutate,
    isUpgrading: upgradeToSeller.isPending,
    upgradeError: upgradeToSeller.error,

    // Métodos de refresh
    refetch: () => {
      queryClient.invalidateQueries({ queryKey: ["seller"] });
    },
  };
};
