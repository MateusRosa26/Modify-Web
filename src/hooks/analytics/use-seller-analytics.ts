import { useQuery } from "@tanstack/react-query";
import { supabase } from "../../lib/supabase";

// Declaração global para __DEV__ (React Native)
declare const __DEV__: boolean;

// Interface para analytics FREE do vendedor
export interface SellerAnalytics {
  // Métricas básicas (7/30/60 dias)
  product_views: number;      // Visitas no produto
  store_views: number;        // Visitas na loja
  sales_count: number;        // Vendas realizadas
  sales_revenue: number;      // Receita total
  order_reviews: number;      // ✅ ADICIONADO: Pedidos (revisões de carrinho)
  
  // Métricas calculadas (7/30/60 dias)
  conversion_rate: number;    // Taxa de conversão
  avg_ticket: number;         // Ticket Médio
  
  // Métricas especiais
  customer_rating: number;    // Avaliação Média (90 dias)
  pending_balance: number;    // Saldo a Receber (atual)
}

// Hook temporário para dados do Mercado Pago
export const useMercadoPagoData = (period: string) => {
  return useQuery({
    queryKey: ["mercado-pago", "analytics", period],
    queryFn: async () => {
      // TODO: Implementar integração real com Mercado Pago
      // Por enquanto, retorna dados mockados
      return {
        sales_revenue: 0,      // Mock temporário - será substituído pela API real
        pending_balance: 0     // Mock temporário - será substituído pela API real
      };
    },
    staleTime: 5 * 60 * 1000, // 5 minutos
    retry: 2
  });
};

export const useSellerAnalytics = (period: '7d' | '30d' | '60d' = '30d') => {
  // Buscar dados do Mercado Pago (temporário)
  const { data: mercadoPagoData } = useMercadoPagoData(period);

  return useQuery({
    queryKey: ["seller", "analytics", period],
    staleTime: 0, // Sempre buscar dados frescos
    gcTime: 0, // Não cachear
    refetchOnMount: true, // Refetch ao montar
    refetchOnWindowFocus: true, // Refetch ao focar
    queryFn: async (): Promise<SellerAnalytics> => {
      if (__DEV__) {
        console.log("📊 Buscando analytics do vendedor para período:", period);
      }

      const { data: { user } } = await supabase.auth.getUser();
      if (!user) {
        throw new Error("Usuário não autenticado");
      }

      // Usar user.id diretamente
      const sellerId = user.id;

      try {
        // Determinar período
        const days = period === '7d' ? 7 : period === '30d' ? 30 : 60;
        const startDate = new Date();
        startDate.setDate(startDate.getDate() - days);

        // Buscar dados dos últimos 90 dias (inclui período + avaliação)
        const ratingStartDate = new Date();
        ratingStartDate.setDate(ratingStartDate.getDate() - 90);
        
        if (__DEV__) {
          console.log("📊 Período selecionado:", period, "dias:", days);
          console.log("📊 Data de início:", startDate.toISOString().split('T')[0]);
          console.log("📊 Seller ID:", user.id);
        }
        
        const { data: allMetrics, error: metricsError } = await supabase
          .from('analytics_daily_metrics')
          .select('*')
          .eq('seller_id', sellerId)
          .gte('date', ratingStartDate.toISOString().split('T')[0])
          .order('date', { ascending: false });

        if (__DEV__) {
          console.log("📊 Métricas encontradas:", allMetrics?.length || 0);
          console.log("📊 Dados brutos:", allMetrics);
        }

        // Separar dados do período e dados de avaliação
        const dailyMetrics = allMetrics?.filter(day => {
          const dayDate = new Date(day.date);
          dayDate.setHours(0, 0, 0, 0);
          const isInPeriod = dayDate >= startDate;
          
          if (__DEV__) {
            console.log(`📊 Analytics FREE - Filtro de data: ${day.date} >= ${startDate.toISOString().split('T')[0]} = ${isInPeriod}`);
          }
          
          return isInPeriod;
        }) || [];
        
        const ratingMetrics = allMetrics?.filter(day => 
          day.customer_rating && day.customer_rating > 0
        ) || [];

        if (metricsError) {
          if (__DEV__) {
            console.error("❌ Erro ao buscar métricas:", metricsError);
          }
          throw metricsError;
        }

        // Agregar dados do período
        const aggregated = dailyMetrics?.reduce((acc, day) => ({
          product_views: acc.product_views + (day.product_views || 0),
          store_views: acc.store_views + (day.store_views || 0),
          sales_count: acc.sales_count + (day.sales_count || 0),
          sales_revenue: acc.sales_revenue + (day.sales_revenue || 0),
          order_reviews: acc.order_reviews + (day.order_reviews || 0), // ✅ ADICIONADO: order_reviews
          pending_balance: day.pending_balance || acc.pending_balance  // Último valor
        }), {
          product_views: 0,
          store_views: 0,
          sales_count: 0,
          sales_revenue: 0,
          order_reviews: 0, // ✅ ADICIONADO: order_reviews
          pending_balance: 0
        }) || {
          product_views: 0,
          store_views: 0,
          sales_count: 0,
          sales_revenue: 0,
          order_reviews: 0, // ✅ ADICIONADO: order_reviews
          pending_balance: 0
        };

        if (__DEV__) {
          console.log("📊 Analytics FREE - Dados filtrados para período:", dailyMetrics);
          console.log("📊 Analytics FREE - Dados agregados:", aggregated);
          console.log("📊 Analytics FREE - Sales Count:", aggregated.sales_count);
          console.log("📊 Analytics FREE - Sales Revenue:", aggregated.sales_revenue);
          
          // Debug detalhado para identificar discrepâncias
          console.log("🔍 DEBUG FREE - Período selecionado:", period, "dias:", days);
          console.log("🔍 DEBUG FREE - Data de início:", startDate.toISOString().split('T')[0]);
          console.log("🔍 DEBUG FREE - Seller ID:", sellerId);
          console.log("🔍 DEBUG FREE - Total de registros encontrados:", allMetrics?.length || 0);
          console.log("🔍 DEBUG FREE - Registros do período:", dailyMetrics.length);
          
          // Mostrar cada registro individualmente
          dailyMetrics.forEach((day, index) => {
            console.log(`🔍 DEBUG FREE - Dia ${index + 1}: ${day.date} - Sales: ${day.sales_count}, Revenue: ${day.sales_revenue}`);
          });
        }

        // Calcular métricas derivadas
        const totalViews = aggregated.product_views + aggregated.store_views;
        const conversion_rate = totalViews > 0 ? (aggregated.sales_count / totalViews) * 100 : 0;
        
        // Calcular média de avaliação (sempre dos últimos 90 dias, independente do período)
        const ratingDays = ratingMetrics?.filter(day => day.customer_rating > 0).length || 1;
        const avg_customer_rating = ratingDays > 0 
          ? ratingMetrics.reduce((sum, day) => sum + day.customer_rating, 0) / ratingDays 
          : 0;

        // Usar dados do Mercado Pago quando disponíveis
        const finalSalesRevenue = mercadoPagoData?.sales_revenue || aggregated.sales_revenue;
        const finalPendingBalance = mercadoPagoData?.pending_balance || aggregated.pending_balance;
        const finalAvgTicket = aggregated.sales_count > 0 ? finalSalesRevenue / aggregated.sales_count : 0;

        const result: SellerAnalytics = {
          product_views: aggregated.product_views,
          store_views: aggregated.store_views,
          sales_count: aggregated.sales_count,
          sales_revenue: finalSalesRevenue,
          order_reviews: aggregated.order_reviews, // ✅ ADICIONADO: order_reviews
          conversion_rate: Math.round(conversion_rate * 100) / 100, // Arredondar para 2 casas decimais
          avg_ticket: Math.round(finalAvgTicket * 100) / 100, // Arredondar para 2 casas decimais
          customer_rating: Math.round(avg_customer_rating * 100) / 100, // Arredondar para 2 casas decimais
          pending_balance: finalPendingBalance
        };

        if (__DEV__) {
          console.log("✅ Analytics calculadas:", result);
        }

        return result;

      } catch (error) {
        if (__DEV__) {
          console.error("❌ Erro ao calcular analytics:", error);
        }
        
        // Retornar dados vazios em caso de erro (não mockados)
        return {
          product_views: 0,
          store_views: 0,
          sales_count: 0,
          sales_revenue: 0,
          conversion_rate: 0,
          avg_ticket: 0,
          customer_rating: 0,
          pending_balance: 0,
          order_reviews: 0
        };
      }
    },
    retry: 2
  });
};
