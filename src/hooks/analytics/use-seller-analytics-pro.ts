import { useQuery } from "@tanstack/react-query";
import { supabase } from "../../lib/supabase";

// Declaração global para __DEV__ (React Native)
declare const __DEV__: boolean;

// Interface para analytics PRO do vendedor
export interface SellerAnalyticsPro {
  // Herança do FREE (todas as métricas básicas)
  product_views: number;      // Visitas no produto
  store_views: number;        // Visitas na loja
  sales_count: number;        // Vendas realizadas
  sales_revenue: number;      // Receita total
  order_reviews: number;      // Pedidos (revisões de carrinho)
  conversion_rate: number;    // Taxa de conversão
  avg_ticket: number;         // Ticket Médio
  customer_rating: number;    // Avaliação Média (90 dias)
  pending_balance: number;    // Saldo a Receber

  // Analytics avançadas
  cart_abandonment: number;   // % de carrinhos abandonados (desde abertura da loja)
  cart_abandonment_data?: {  // Dados do cálculo de abandono (desde abertura)
    total_unique_carts: number;
    total_sales: number;
    abandoned_carts: number;
  };
  cart_abandonment_period?: {  // Dados do abandono do período atual (para consistência com funil)
    total_unique_carts: number;
    total_sales: number;
    abandoned_carts: number;
    abandonment_rate: number;
  };
  repeat_customers: number;   // % de clientes que compraram mais de uma vez
  repeat_customers_count: number; // Número absoluto de clientes recorrentes
  total_customers: number;    // Total de clientes desde abertura
  churn_rate: number;         // % de clientes que não voltaram a comprar após x tempo
  
  // Produtos top (performance individual rankeada)
  top_products: Array<{
    product_id: string;
    name: string;
    views: number;
    sales: number;
    revenue: number;
    conversion_rate: number;
    rank: number;
  }>;
  
  // Todos os produtos ativos (para seção "Produtos Mais Vendidos" completa)
  all_products: Array<{
    product_id: string;
    name: string;
    image_url?: string | null;
    category_id?: string | null;
    category_name?: string | null;
    views: number;
    sales: number;
    revenue: number;
    conversion_rate: number;
  }>;
  
  // Lista de categorias com produtos ativos (para filtro)
  product_categories: Array<{
    id: string;
    name: string;
  }>;
  
  // Taxa de conversão por produto
  product_conversion_rates: Array<{
    product_id: string;
    name: string;
    views: number;
    sales: number;
    conversion_rate: number;
  }>;
  
  // Horários de pico (otimização temporal)
  peak_hours: Array<{
    hour: number;
    views: number;
    sales: number;
    conversion_rate: number;
  }>;
  
  // Funil de vendas completo (5 etapas - COMO UMA PENEIRA)
  sales_funnel: {
    store_views: number;           // 3.000 (100% - base inicial)
    product_views: number;         // 2.000 (66% dos 3.000)
    cart_adds: number;             // 1.500 (50% dos 3.000)
    order_reviews: number;         // 1.200 (40% dos 3.000)
    sales_completed: number;       // 900 (30% dos 3.000)
    
    funnel_percentages: {
      store_to_product: number;    // 66% (2.000/3.000)
      product_to_cart: number;     // 50% (1.500/3.000)
      cart_to_review: number;      // 40% (1.200/3.000)
      review_to_sale: number;      // 30% (900/3.000)
    };
  };
  
  // Análise de ticket médio por categoria
  category_performance: Array<{
    category: string;
    avg_ticket: number;
    revenue: number;
    sales_count: number;
    views: number;
    cart_adds: number;
    upsell_potential: number;
  }>;
  
  // Receita recorrente de clientes fiéis
  loyal_customers_revenue: number;
  loyal_customers_percentage: number;
  
  // Analytics avançadas (novas)
  total_stock_value: number;           // Valor total em estoque
  cancelled_orders_count: number;      // Quantidade de pedidos cancelados
  cancelled_orders_percentage: number;  // Percentual de pedidos cancelados
  refunded_orders_count: number;       // Quantidade de devoluções
  refunded_orders_percentage: number;  // Percentual de devoluções
  
  // Comparativo de períodos
  period_comparison: {
    current_period: {
      product_views: number;
      store_views: number;
      sales_count: number;
      sales_revenue: number;
      conversion_rate: number;
      avg_ticket: number;
      customer_rating: number;
      pending_balance: number;
    };
    previous_period: {
      product_views: number;
      store_views: number;
      sales_count: number;
      sales_revenue: number;
      conversion_rate: number;
      avg_ticket: number;
      customer_rating: number;
      pending_balance: number;
    };
    growth_percentage: number;
    period_type: 'week' | 'month' | 'quarter';
  };
  
  // % de devoluções/troca
  return_rate: number;
  return_analysis: Array<{
    product_id: string;
    name: string;
    return_rate: number;
    return_count: number;
    total_sales: number;
  }>;
  
  // Insights automáticos
  insights: Array<{
    id: string;
    type: 'recommendation' | 'alert' | 'trend' | 'opportunity';
    title: string;
    description: string;
    priority: 'low' | 'medium' | 'high' | 'critical';
    category: string;
    is_actionable: boolean;
    action_url?: string;
  }>;
  
  // Períodos customizados
  custom_period_data?: {
    start_date: string;
    end_date: string;
    data: {
      product_views: number;
      store_views: number;
      sales_count: number;
      sales_revenue: number;
      conversion_rate: number;
      avg_ticket: number;
      customer_rating: number;
      pending_balance: number;
    };
  };
  
  // Exportação de dados
  export_data: {
    csv_url?: string;
    excel_url?: string;
    pdf_url?: string;
    last_exported: string;
  };
  
  // Data de abertura da loja (para exibição)
  store_created_at: string;
  
  // Segmentação de clientes por recência
  customer_segmentation: {
    ativo: {
      count: number;
      percentage: number;
      days_range: string;
      justification: string;
    };
    precisa_atencao: {
      count: number;
      percentage: number;
      days_range: string;
      justification: string;
    };
    em_risco: {
      count: number;
      percentage: number;
      days_range: string;
      justification: string;
    };
    dormente: {
      count: number;
      percentage: number;
      days_range: string;
      justification: string;
    };
    inativo: {
      count: number;
      percentage: number;
      days_range: string;
      justification: string;
    };
  };
}

// Hook para analytics PRO do vendedor
export const useSellerAnalyticsPro = (period: '7d' | '30d' | '60d' | '90d' = '30d') => {
  return useQuery({
    queryKey: ["seller", "analytics-pro", period],
    queryFn: async (): Promise<SellerAnalyticsPro> => {
      const { data: { user } } = await supabase.auth.getUser();
      
      if (__DEV__) {
        console.log("===========================================");
        console.log("🔄 INICIANDO CÁLCULO DE ANALYTICS PRO");
        console.log("📊 Período selecionado:", period);
        console.log("📊 Query Key:", ["seller", "analytics-pro", period]);
        console.log("📊 User ID:", user?.id);
        console.log("===========================================");
      }
      if (!user) {
        throw new Error("Usuário não autenticado");
      }

      // Buscar seller_profile.id e data de criação da loja
      const { data: sellerProfile, error: profileError } = await supabase
        .from('seller_profiles')
        .select('id, created_at')
        .eq('user_id', user.id)
        .single();

      if (profileError || !sellerProfile) {
        throw new Error("Perfil do vendedor não encontrado");
      }

      const sellerId = user.id; // Para analytics tables (user_id - como está sendo salvo)
      const sellerProfileId = sellerProfile.id; // Para products JOINs
      
      // Data de abertura da loja (para Analytics Avançadas estáticas)
      const storeStartDate = new Date(sellerProfile.created_at);
      storeStartDate.setHours(0, 0, 0, 0);

      if (__DEV__) {
        console.log("📊 User ID:", user.id);
        console.log("📊 Seller Profile ID:", sellerProfileId);
      }

      try {
        // Determinar período
        const days = period === '7d' ? 7 : period === '30d' ? 30 : period === '60d' ? 60 : 90;
        const startDate = new Date();
        startDate.setDate(startDate.getDate() - days);
        startDate.setHours(0, 0, 0, 0); // Zerar horas para comparação correta
        const endDate = new Date();
        endDate.setHours(23, 59, 59, 999); // Final do dia de hoje

        if (__DEV__) {
          console.log("📅 PERÍODO CALCULADO:", {
            period,
            days,
            startDate: startDate.toISOString(),
            startDateFormatted: startDate.toISOString().split('T')[0],
            endDate: endDate.toISOString(),
            endDateFormatted: endDate.toISOString().split('T')[0]
          });
        }

        // Buscar dados dos últimos 90 dias (inclui período + avaliação)
        const ratingStartDate = new Date();
        ratingStartDate.setDate(ratingStartDate.getDate() - 90);
        ratingStartDate.setHours(0, 0, 0, 0);

        
        const { data: allMetrics, error: metricsError } = await supabase
          .from('analytics_daily_metrics')
          .select('*')
          .eq('seller_id', sellerId)
          .gte('date', ratingStartDate.toISOString().split('T')[0])
          .order('date', { ascending: false });

        if (__DEV__) {
          console.log("📊 Analytics PRO - Total de métricas encontradas:", allMetrics?.length || 0);
          console.log("📊 Analytics PRO - Dados brutos:", allMetrics);
        }

        // Separar dados do período e dados de avaliação - MESMA LÓGICA DO FREE
        const dailyMetrics = allMetrics?.filter(day => {
          const dayDate = new Date(day.date);
          dayDate.setHours(0, 0, 0, 0);
          const isInPeriod = dayDate >= startDate;
          
          if (__DEV__) {
            console.log(`📊 Analytics PRO - Filtro de data: ${day.date} >= ${startDate.toISOString().split('T')[0]} = ${isInPeriod}`);
          }
          
          return isInPeriod;
        }) || [];
        
        const ratingMetrics = allMetrics?.filter(day => 
          day.customer_rating && day.customer_rating > 0
        ) || [];

        if (__DEV__) {
          console.log("📊 Total de métricas encontradas:", allMetrics?.length || 0);
          console.log("📊 Métricas do período:", dailyMetrics.length);
          console.log("📊 Dados do período:", dailyMetrics);
        }

        if (metricsError) {
          if (__DEV__) {
            console.error("❌ Erro ao buscar métricas:", metricsError);
          }
          throw metricsError;
        }

        // ===== BUSCAR DADOS DIRETAMENTE DAS FONTES (NÃO USAR analytics_daily_metrics) =====
        // analytics_daily_metrics pode estar desatualizado ou não ter dados recentes
        // Buscar diretamente de:
        // 1. analytics_product_metrics + eventos brutos (para product_views)
        // 2. analytics_events (para store_views, cart_adds, order_reviews)
        // 3. orders (para sales_count, sales_revenue - fonte mais confiável)
        
        // Inicializar agregado
        let aggregated = {
          product_views: 0,
          store_views: 0,
          cart_adds: 0,
          sales_count: 0,
          sales_revenue: 0,
          order_reviews: 0,
          pending_balance: 0
        };

        // 1. BUSCAR STORE_VIEWS de eventos brutos
        const { data: storeViewEvents, error: storeViewEventsError } = await supabase
          .from('analytics_events')
          .select('id')
          .eq('seller_id', sellerId)
          .eq('event_type', 'store_view')
          .gte('created_at', startDate.toISOString())
          .lte('created_at', endDate.toISOString());
        
        if (storeViewEventsError) {
          // Tratar erro 401 silenciosamente
          if (storeViewEventsError.code === 'PGRST301' || storeViewEventsError.message?.includes('401') || storeViewEventsError.status === 401) {
            if (__DEV__) {
              console.warn("⚠️ Erro 401 ao buscar store_views (não autorizado). Analytics não será carregado.");
            }
          } else if (__DEV__) {
            console.warn("⚠️ Erro ao buscar store_views de eventos brutos:", storeViewEventsError);
          }
        }
        aggregated.store_views = storeViewEvents?.length || 0;

        // 2. BUSCAR CART_ADDS de eventos brutos
        const { data: cartAddEventsRaw, error: cartAddEventsRawError } = await supabase
          .from('analytics_events')
          .select('id')
          .eq('seller_id', sellerId)
          .eq('event_type', 'cart_add')
          .gte('created_at', startDate.toISOString())
          .lte('created_at', endDate.toISOString());
        
        if (cartAddEventsRawError) {
          // Tratar erro 401 silenciosamente
          if (cartAddEventsRawError.code === 'PGRST301' || cartAddEventsRawError.message?.includes('401') || cartAddEventsRawError.status === 401) {
            if (__DEV__) {
              console.warn("⚠️ Erro 401 ao buscar cart_adds (não autorizado). Analytics não será carregado.");
            }
          } else if (__DEV__) {
            console.warn("⚠️ Erro ao buscar cart_adds de eventos brutos:", cartAddEventsRawError);
          }
        }
        aggregated.cart_adds = cartAddEventsRaw?.length || 0;

        // 3. BUSCAR ORDER_REVIEWS de eventos brutos
        const { data: orderReviewEvents, error: orderReviewEventsError } = await supabase
          .from('analytics_events')
          .select('id')
          .eq('seller_id', sellerId)
          .eq('event_type', 'order_review')
          .gte('created_at', startDate.toISOString())
          .lte('created_at', endDate.toISOString());
        
        if (orderReviewEventsError && __DEV__) {
          console.warn("⚠️ Erro ao buscar order_reviews de eventos brutos:", orderReviewEventsError);
        }
        aggregated.order_reviews = orderReviewEvents?.length || 0;

        // 4. BUSCAR SALES_COUNT e SALES_REVENUE de orders (fonte mais confiável)
        const { data: periodOrders, error: periodOrdersError } = await supabase
          .from('orders')
          .select('id, total_amount')
          .eq('seller_id', sellerProfileId)
          .in('status', ['PAYMENT_CONFIRMED', 'IN_PRODUCTION', 'READY_TO_SHIP', 'SHIPPED', 'DELIVERED', 'COMPLETED'])
          .gte('created_at', startDate.toISOString())
          .lte('created_at', endDate.toISOString());
        
        if (periodOrdersError && __DEV__) {
          console.warn("⚠️ Erro ao buscar sales de orders:", periodOrdersError);
        }
        aggregated.sales_count = periodOrders?.length || 0;
        aggregated.sales_revenue = periodOrders?.reduce((sum, order) => sum + parseFloat(String(order.total_amount || 0)), 0) || 0;

        // 5. BUSCAR PENDING_BALANCE (último valor de analytics_daily_metrics ou calcular)
        // Usar último valor de pending_balance de dailyMetrics se disponível
        if (dailyMetrics && dailyMetrics.length > 0) {
          const lastMetric = dailyMetrics[dailyMetrics.length - 1];
          aggregated.pending_balance = lastMetric.pending_balance || 0;
        }

        // product_views será calculado abaixo com analytics_product_metrics + eventos brutos

        // ===== COMPLEMENTAR product_views COM analytics_product_metrics E EVENTOS BRUTOS =====
        // Buscar de analytics_product_metrics (fonte principal para views por produto)
        const startDateStr = startDate.toISOString().split('T')[0];
        const endDateStr = endDate.toISOString().split('T')[0];
        
        const { data: productMetricsViews, error: productMetricsViewsError } = await supabase
          .from('analytics_product_metrics')
          .select('views, date')
          .eq('seller_id', sellerId)
          .gte('date', startDateStr)
          .lte('date', endDateStr);

        if (productMetricsViewsError && __DEV__) {
          console.warn("⚠️ Erro ao buscar product_views de analytics_product_metrics:", productMetricsViewsError);
        }

        // Somar views de analytics_product_metrics
        const totalViewsFromProductMetrics = productMetricsViews?.reduce((sum, metric) => sum + (metric.views || 0), 0) || 0;

        // Buscar eventos brutos de product_view do período
        const { data: rawProductViews, error: rawProductViewsError } = await supabase
          .from('analytics_events')
          .select('id')
          .eq('seller_id', sellerId)
          .eq('event_type', 'product_view')
          .gte('created_at', startDate.toISOString())
          .lte('created_at', endDate.toISOString());

        if (rawProductViewsError && __DEV__) {
          // Tratar erro 401 silenciosamente
          if (rawProductViewsError.code === 'PGRST301' || rawProductViewsError.message?.includes('401') || rawProductViewsError.status === 401) {
            if (__DEV__) {
              console.warn("⚠️ Erro 401 ao buscar product_views (não autorizado). Analytics não será carregado.");
            }
          } else if (__DEV__) {
            console.warn("⚠️ Erro ao buscar product_views de analytics_events:", rawProductViewsError);
          }
        }

        const totalViewsFromRawEvents = rawProductViews?.length || 0;

        // Usar o maior valor entre as três fontes (garante que não perdemos dados)
        // Prioridade: analytics_product_metrics > eventos brutos > analytics_daily_metrics
        const finalProductViews = Math.max(
          aggregated.product_views,
          totalViewsFromProductMetrics,
          totalViewsFromRawEvents
        );

        if (__DEV__) {
          console.log("🔍 DEBUG - product_views de diferentes fontes:", {
            from_analytics_daily_metrics: aggregated.product_views,
            from_analytics_product_metrics: totalViewsFromProductMetrics,
            from_raw_events: totalViewsFromRawEvents,
            final_product_views: finalProductViews
          });
        }

        // Atualizar aggregated com o valor final
        aggregated.product_views = finalProductViews;

        if (__DEV__) {
          console.log("📊 Analytics PRO - Dados filtrados para período:", dailyMetrics);
          console.log("📊 Analytics PRO - Dados agregados:", aggregated);
          console.log("📊 Analytics PRO - Sales Count:", aggregated.sales_count);
          console.log("📊 Analytics PRO - Sales Revenue:", aggregated.sales_revenue);
          console.log("📊 Analytics PRO - Cart Adds:", aggregated.cart_adds);
          console.log("📊 Analytics PRO - Order Reviews:", aggregated.order_reviews);
          
          // Debug detalhado para identificar discrepâncias
          console.log("🔍 DEBUG - Período selecionado:", period, "dias:", days);
          console.log("🔍 DEBUG - Data de início:", startDate.toISOString().split('T')[0]);
          console.log("🔍 DEBUG - Seller ID:", sellerId);
          console.log("🔍 DEBUG - Total de registros encontrados:", allMetrics?.length || 0);
          console.log("🔍 DEBUG - Registros do período:", dailyMetrics.length);
          
          // Mostrar cada registro individualmente
          dailyMetrics.forEach((day, index) => {
            console.log(`🔍 DEBUG - Dia ${index + 1}: ${day.date} - Sales: ${day.sales_count}, Revenue: ${day.sales_revenue}, Cart Adds: ${day.cart_adds}, Order Reviews: ${day.order_reviews}`);
          });
        }

        // Calcular métricas derivadas (FREE)
        const totalViews = aggregated.product_views + aggregated.store_views;
        const conversion_rate = totalViews > 0 ? (aggregated.sales_count / totalViews) * 100 : 0;
        const avg_ticket = aggregated.sales_count > 0 ? aggregated.sales_revenue / aggregated.sales_count : 0;
        
        // Calcular média de avaliação (sempre dos últimos 90 dias, independente do período)
        const ratingDays = ratingMetrics?.filter(day => day.customer_rating > 0).length || 1;
        const avg_customer_rating = ratingDays > 0 
          ? ratingMetrics.reduce((sum, day) => sum + day.customer_rating, 0) / ratingDays 
          : 0;

        // ===== ANALYTICS AVANÇADAS =====

        // 1. CART ABANDONMENT (desde abertura da loja - estático)
        // Contar carrinhos únicos (user_id + data), não eventos de produtos adicionados
        const { data: cartEvents } = await supabase
          .from('analytics_events')
          .select('event_data, created_at')
          .eq('seller_id', sellerId)
          .eq('event_type', 'cart_add')
          .gte('created_at', storeStartDate.toISOString());

        // Contar carrinhos únicos: user_id + data (um carrinho = um usuário por dia)
        const uniqueCarts = new Set<string>();
        
        cartEvents?.forEach(event => {
          const userId = event.event_data?.user_id;
          const eventDate = event.created_at ? new Date(event.created_at).toISOString().split('T')[0] : null;
          
          if (userId && eventDate) {
            uniqueCarts.add(`${userId}_${eventDate}`);
          }
        });

        const totalUniqueCarts = uniqueCarts.size;

        // Buscar vendas únicas (pedidos, não eventos de venda)
        // Usar orders como fonte principal (mais confiável)
        const { data: allTimeOrders } = await supabase
          .from('orders')
          .select('id, created_at')
          .eq('seller_id', sellerProfileId)
          .in('status', ['PAYMENT_CONFIRMED', 'IN_PRODUCTION', 'READY_TO_SHIP', 'SHIPPED', 'DELIVERED', 'COMPLETED'])
          .gte('created_at', storeStartDate.toISOString());

        const totalSales = allTimeOrders?.length || 0;

        // Calcular abandono: % de carrinhos únicos que não viraram venda
        const abandonedCarts = Math.max(0, totalUniqueCarts - totalSales);
        const cart_abandonment = totalUniqueCarts > 0 
          ? Math.min(100, Math.max(0, (abandonedCarts / totalUniqueCarts) * 100))
          : 0;

        // Dados do cálculo de abandono para exibição na interface
        const cart_abandonment_data = {
          total_unique_carts: totalUniqueCarts,
          total_sales: totalSales,
          abandoned_carts: abandonedCarts
        };

        // 2. REPEAT CUSTOMERS (desde abertura da loja)
        // Buscar de analytics_events e também de orders (mais confiável)
        const { data: allSales } = await supabase
          .from('analytics_events')
          .select('event_data')
          .eq('seller_id', sellerId)
          .eq('event_type', 'sale')
          .gte('created_at', storeStartDate.toISOString());

        // Também buscar de orders diretamente (desde abertura da loja)
        const { data: ordersData } = await supabase
          .from('orders')
          .select('user_id, created_at, total_amount')
          .eq('seller_id', sellerProfileId)
          .in('status', ['PAYMENT_CONFIRMED', 'IN_PRODUCTION', 'READY_TO_SHIP', 'SHIPPED', 'DELIVERED', 'COMPLETED'])
          .gte('created_at', storeStartDate.toISOString());

        const customerCounts: { [key: string]: number } = {};
        
        // Processar vendas de analytics_events
        allSales?.forEach(sale => {
          const userId = sale.event_data?.user_id;
          if (userId) {
            customerCounts[userId] = (customerCounts[userId] || 0) + 1;
          }
        });

        // Processar vendas de orders (mais confiável)
        ordersData?.forEach(order => {
          if (order.user_id) {
            customerCounts[order.user_id] = (customerCounts[order.user_id] || 0) + 1;
          }
        });

        const totalCustomers = Object.keys(customerCounts).length;
        const repeatCustomers = Object.values(customerCounts).filter(count => count > 1).length;
        const repeat_customers = totalCustomers > 0 ? (repeatCustomers / totalCustomers) * 100 : 0;

        // 3. CHURN RATE (desde abertura da loja - clientes que não compraram nos últimos 30 dias)
        // Buscar todos os clientes que já compraram desde a abertura da loja
        const { data: allTimeSales } = await supabase
          .from('orders')
          .select('user_id, created_at')
          .eq('seller_id', sellerProfileId)
          .in('status', ['PAYMENT_CONFIRMED', 'IN_PRODUCTION', 'READY_TO_SHIP', 'SHIPPED', 'DELIVERED', 'COMPLETED'])
          .gte('created_at', storeStartDate.toISOString());

        const allTimeCustomers: { [key: string]: Date } = {};
        allTimeSales?.forEach(order => {
          if (order.user_id) {
            const orderDate = new Date(order.created_at);
            if (!allTimeCustomers[order.user_id] || orderDate > allTimeCustomers[order.user_id]) {
              allTimeCustomers[order.user_id] = orderDate;
            }
          }
        });

        // Clientes que compraram nos últimos 30 dias (período fixo para análise de churn)
        const thirtyDaysAgo = new Date();
        thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);
        thirtyDaysAgo.setHours(0, 0, 0, 0);

        const { data: recentSales } = await supabase
          .from('orders')
          .select('user_id, created_at')
          .eq('seller_id', sellerProfileId)
          .in('status', ['PAYMENT_CONFIRMED', 'IN_PRODUCTION', 'READY_TO_SHIP', 'SHIPPED', 'DELIVERED', 'COMPLETED'])
          .gte('created_at', thirtyDaysAgo.toISOString());

        const recentCustomerIds = new Set(recentSales?.map(sale => sale.user_id).filter(Boolean) || []);
        
        // Clientes que compraram desde a abertura mas não nos últimos 30 dias
        const churnedCustomers = Object.keys(allTimeCustomers).filter(customerId => {
          const lastPurchaseDate = allTimeCustomers[customerId];
          return lastPurchaseDate < thirtyDaysAgo && !recentCustomerIds.has(customerId);
        });

        const totalAllTimeCustomers = Object.keys(allTimeCustomers).length;
        const churn_rate = totalAllTimeCustomers > 0 ? (churnedCustomers.length / totalAllTimeCustomers) * 100 : 0;

        // ===== SEGMENTAÇÃO DE CLIENTES POR RECÊNCIA =====
        const today = new Date();
        today.setHours(0, 0, 0, 0);

        const segmentCounts = {
          ativo: 0,
          precisa_atencao: 0,
          em_risco: 0,
          dormente: 0,
          inativo: 0
        };

        // Calcular dias desde última compra para cada cliente e categorizar
        Object.entries(allTimeCustomers).forEach(([_, lastPurchaseDate]) => {
          // Normalizar data da última compra para evitar problemas de timezone/hora
          const normalizedLastPurchase = new Date(lastPurchaseDate);
          normalizedLastPurchase.setHours(0, 0, 0, 0);
          
          const daysSinceLastPurchase = Math.floor(
            (today.getTime() - normalizedLastPurchase.getTime()) / (1000 * 60 * 60 * 24)
          );

          // Proteção contra valores negativos (caso de dados inconsistentes)
          if (daysSinceLastPurchase < 0) {
            // Se a última compra for no futuro (dados inconsistentes), tratar como ativo
            segmentCounts.ativo++;
            return;
          }

          if (daysSinceLastPurchase <= 60) {
            segmentCounts.ativo++;
          } else if (daysSinceLastPurchase >= 61 && daysSinceLastPurchase <= 90) {
            segmentCounts.precisa_atencao++;
          } else if (daysSinceLastPurchase >= 91 && daysSinceLastPurchase <= 150) {
            segmentCounts.em_risco++;
          } else if (daysSinceLastPurchase >= 151 && daysSinceLastPurchase <= 270) {
            segmentCounts.dormente++;
          } else {
            segmentCounts.inativo++;
          }
        });

        // Calcular percentuais
        const customer_segmentation = {
          ativo: {
            count: segmentCounts.ativo,
            percentage: totalAllTimeCustomers > 0 ? (segmentCounts.ativo / totalAllTimeCustomers) * 100 : 0,
            days_range: "0-60 dias",
            justification: "Compraram recentemente e estão engajados com a sua marca"
          },
          precisa_atencao: {
            count: segmentCounts.precisa_atencao,
            percentage: totalAllTimeCustomers > 0 ? (segmentCounts.precisa_atencao / totalAllTimeCustomers) * 100 : 0,
            days_range: "61-90 dias",
            justification: "Começando a esfriar, é um bom momento para reengajar"
          },
          em_risco: {
            count: segmentCounts.em_risco,
            percentage: totalAllTimeCustomers > 0 ? (segmentCounts.em_risco / totalAllTimeCustomers) * 100 : 0,
            days_range: "91-150 dias",
            justification: "Passou mais de uma temporada sem comprar. Esses clientes precisam de atenção"
          },
          dormente: {
            count: segmentCounts.dormente,
            percentage: totalAllTimeCustomers > 0 ? (segmentCounts.dormente / totalAllTimeCustomers) * 100 : 0,
            days_range: "151-270 dias",
            justification: "Faz tempo que não aparecem, precisam de um incentivo forte para trazê-los de volta"
          },
          inativo: {
            count: segmentCounts.inativo,
            percentage: totalAllTimeCustomers > 0 ? (segmentCounts.inativo / totalAllTimeCustomers) * 100 : 0,
            days_range: "270+ dias",
            justification: "Clientes que não compram há mais de 9 meses tem baixa probabilidade de retorno"
          }
        };

        // ===== PRODUTOS TOP =====

        // Buscar eventos de analytics para produtos
        const { data: productEvents } = await supabase
          .from('analytics_events')
          .select('product_id, event_type, event_data, created_at')
          .eq('seller_id', sellerId)
          .in('event_type', ['product_view', 'sale'])
          .gte('created_at', startDate.toISOString());

        // Buscar produtos do vendedor
        const { data: products } = await supabase
          .from('products')
          .select('id, name, created_at')
          .eq('seller_id', sellerProfileId);

        // Buscar vendas de orders para complementar analytics_events (fonte mais confiável)
        const { data: productOrders } = await supabase
          .from('orders')
          .select(`
            id,
            created_at,
            order_items!inner(
              product_id,
              quantity,
              unit_price
            )
          `)
          .eq('seller_id', sellerProfileId)
          .in('status', ['PAYMENT_CONFIRMED', 'IN_PRODUCTION', 'READY_TO_SHIP', 'SHIPPED', 'DELIVERED', 'COMPLETED'])
          .gte('created_at', startDate.toISOString());

        // Agregar métricas por produto
        const productAggregated: { [key: string]: any } = {};
        
        // Inicializar produtos
        products?.forEach(product => {
          productAggregated[product.id] = {
            product_id: product.id,
            name: product.name,
            views: 0,
            sales: 0,
            revenue: 0,
            conversion_rate: 0,
            created_at: product.created_at
          };
        });

        // Processar eventos de analytics_events (visualizações e vendas)
        productEvents?.forEach(event => {
          const productId = event.product_id || event.event_data?.product_id;
          if (productId && productAggregated[productId]) {
            if (event.event_type === 'product_view') {
              productAggregated[productId].views += 1;
            } else if (event.event_type === 'sale') {
              productAggregated[productId].sales += 1;
              productAggregated[productId].revenue += parseFloat(event.event_data?.total || '0');
            }
          }
        });

        // Processar vendas de orders (fonte mais confiável - complementa analytics_events)
        productOrders?.forEach(order => {
          const orderItems = Array.isArray(order.order_items) ? order.order_items : [order.order_items];
          
          orderItems.forEach((item: any) => {
            const productId = item.product_id;
            if (productId && productAggregated[productId]) {
              const itemQuantity = item.quantity || 1;
              const itemPrice = parseFloat(String(item.unit_price || 0)) || 0;
              const itemTotal = itemQuantity * itemPrice;
              
              // Adicionar vendas e receita
              productAggregated[productId].sales += itemQuantity;
              productAggregated[productId].revenue += itemTotal;
            }
          });
        });

        // Calcular conversão e ranking
        const top_products = Object.values(productAggregated)
          .map((product: any) => {
            const daysSinceCreation = Math.max(1, Math.ceil((Date.now() - new Date(product.created_at).getTime()) / (1000 * 60 * 60 * 24)));
            const score = (product.sales * product.revenue) / daysSinceCreation;
            const conversion_rate = product.views > 0 ? (product.sales / product.views) * 100 : 0;
            
            return {
              ...product,
              conversion_rate: Math.round(conversion_rate * 100) / 100,
              score
            };
          })
          .sort((a: any, b: any) => b.score - a.score)
          .map((product: any, index) => ({
            product_id: product.product_id,
            name: product.name,
            views: product.views,
            sales: product.sales,
            revenue: product.revenue,
            conversion_rate: product.conversion_rate,
            rank: index + 1
          }));

        // Taxa de conversão por produto
        const product_conversion_rates = top_products.map(product => ({
          product_id: product.product_id,
          name: product.name,
          views: product.views,
          sales: product.sales,
          conversion_rate: product.conversion_rate
        }));

        // ===== HORÁRIOS DE PICO =====

        // Buscar eventos por hora de analytics_events
        const { data: hourlyEvents } = await supabase
          .from('analytics_events')
          .select('event_type, created_at, event_data')
          .eq('seller_id', sellerId)
          .in('event_type', ['product_view', 'store_view', 'sale'])
          .gte('created_at', startDate.toISOString());

        // Buscar também de orders para ter dados mais completos de vendas
        const { data: hourlyOrders } = await supabase
          .from('orders')
          .select('created_at')
          .eq('seller_id', sellerProfileId)
          .in('status', ['PAYMENT_CONFIRMED', 'IN_PRODUCTION', 'READY_TO_SHIP', 'SHIPPED', 'DELIVERED', 'COMPLETED'])
          .gte('created_at', startDate.toISOString());

        // Agrupar por hora
        const hourlyData: { [key: number]: { views: number; sales: number; } } = {};
        
        // Processar eventos de analytics_events
        hourlyEvents?.forEach(event => {
          const hour = new Date(event.created_at).getHours();
          if (!hourlyData[hour]) {
            hourlyData[hour] = { views: 0, sales: 0 };
          }
          if (event.event_type === 'product_view' || event.event_type === 'store_view') {
            hourlyData[hour].views++;
          } else if (event.event_type === 'sale') {
            hourlyData[hour].sales++;
          }
        });

        // Processar vendas de orders (mais confiável)
        hourlyOrders?.forEach(order => {
          const hour = new Date(order.created_at).getHours();
          if (!hourlyData[hour]) {
            hourlyData[hour] = { views: 0, sales: 0 };
          }
          hourlyData[hour].sales++;
        });

        // Distribuir visualizações dos dados agregados proporcionalmente
        // Se não houver eventos suficientes, distribuir as visualizações agregadas
        const totalEventsViews = Object.values(hourlyData).reduce((sum, data) => sum + data.views, 0);
        const totalAggregatedViews = aggregated.product_views + aggregated.store_views;
        const totalEventsSales = Object.values(hourlyData).reduce((sum, data) => sum + data.sales, 0);
        const totalAggregatedSales = aggregated.sales_count;
        
        if (__DEV__) {
          console.log("🕐 PEAK HOURS DEBUG:", {
            totalEventsViews,
            totalAggregatedViews,
            totalEventsSales,
            totalAggregatedSales,
            hourlyDataKeys: Object.keys(hourlyData).length
          });
        }
        
        if (totalEventsViews === 0 && totalAggregatedViews > 0) {
          // Se não há eventos de visualização (deletados após 7 dias), mas há visualizações agregadas
          // Distribuir proporcionalmente baseado em vendas ou uniformemente
          const hoursWithSales = Object.entries(hourlyData)
            .filter(([_, data]) => data.sales > 0)
            .map(([hour]) => parseInt(hour));
          
          if (hoursWithSales.length > 0) {
            // Distribuir visualizações proporcionalmente às vendas
            const totalSalesInHours = hoursWithSales.reduce((sum, hour) => sum + hourlyData[hour].sales, 0);
            hoursWithSales.forEach(hour => {
              const salesProportion = hourlyData[hour].sales / totalSalesInHours;
              hourlyData[hour].views = Math.round(totalAggregatedViews * salesProportion);
            });
            
            // Distribuir o restante uniformemente entre todas as horas
            const remainingViews = totalAggregatedViews - hoursWithSales.reduce((sum, hour) => sum + hourlyData[hour].views, 0);
            const viewsPerHour = Math.floor(remainingViews / 24);
            for (let h = 0; h < 24; h++) {
              if (!hourlyData[h]) hourlyData[h] = { views: 0, sales: 0 };
              hourlyData[h].views += viewsPerHour;
            }
          } else {
            // Se não há vendas, distribuir uniformemente
            const viewsPerHour = Math.floor(totalAggregatedViews / 24);
            for (let h = 0; h < 24; h++) {
              if (!hourlyData[h]) hourlyData[h] = { views: 0, sales: 0 };
              hourlyData[h].views = viewsPerHour;
            }
          }
          
          if (__DEV__) {
            console.log("⚠️ Peak Hours: Eventos de visualização não disponíveis, distribuindo dados agregados proporcionalmente");
          }
        } else if (totalEventsViews > 0 && totalAggregatedViews > totalEventsViews) {
          // Ajustar proporcionalmente se os dados agregados são maiores
          const multiplier = totalAggregatedViews / totalEventsViews;
          Object.keys(hourlyData).forEach(hour => {
            hourlyData[parseInt(hour)].views = Math.round(hourlyData[parseInt(hour)].views * multiplier);
          });
        }
        
        // Ajustar vendas também se necessário
        if (totalEventsSales > 0 && totalAggregatedSales > totalEventsSales) {
          const salesMultiplier = totalAggregatedSales / totalEventsSales;
          Object.keys(hourlyData).forEach(hour => {
            hourlyData[parseInt(hour)].sales = Math.round(hourlyData[parseInt(hour)].sales * salesMultiplier);
          });
        } else if (totalEventsSales === 0 && totalAggregatedSales > 0) {
          // Se não há vendas em eventos, mas há vendas agregadas, distribuir proporcionalmente
          const salesPerHour = Math.floor(totalAggregatedSales / 24);
          for (let h = 0; h < 24; h++) {
            hourlyData[h].sales = salesPerHour;
          }
        }

        // Garantir que todas as 24 horas estejam presentes (inicializar com 0)
        for (let h = 0; h < 24; h++) {
          if (!hourlyData[h]) {
            hourlyData[h] = { views: 0, sales: 0 };
          }
        }

        const peak_hours = Object.entries(hourlyData)
          .map(([hour, data]) => {
            const totalViews = data.views;
            const conversion_rate = totalViews > 0 ? (data.sales / totalViews) * 100 : 0;
            
            return {
              hour: parseInt(hour),
              views: data.views,
              sales: data.sales,
              conversion_rate: Math.round(conversion_rate * 100) / 100
            };
          })
          .sort((a, b) => b.views - a.views);

        // ===== FUNIL DE VENDAS (COMO UMA PENEIRA) =====
        // Contar carrinhos únicos do período atual (user_id + data), não eventos de produtos
        // IMPORTANTE: Eventos brutos são deletados após 7 dias, então usamos fallback para dados agregados
        const { data: periodCartEvents } = await supabase
          .from('analytics_events')
          .select('event_data, created_at')
          .eq('seller_id', sellerId)
          .eq('event_type', 'cart_add')
          .gte('created_at', startDate.toISOString());

        let uniqueCartsCount = 0;

        if (periodCartEvents && periodCartEvents.length > 0) {
          // Se há eventos brutos disponíveis, contar carrinhos únicos (mais preciso)
          const uniqueCartsPeriod = new Set<string>();
          
          periodCartEvents.forEach(event => {
            const userId = event.event_data?.user_id;
            const eventDate = event.created_at ? new Date(event.created_at).toISOString().split('T')[0] : null;
            
            if (userId && eventDate) {
              uniqueCartsPeriod.add(`${userId}_${eventDate}`);
            }
          });

          uniqueCartsCount = uniqueCartsPeriod.size;
        } else {
          // Se não há eventos brutos (foram deletados após 7 dias), usar dados agregados
          // Nota: dados agregados não têm informação de carrinhos únicos, então usamos o total
          // Isso é uma aproximação, mas melhor que zero para períodos > 7 dias
          uniqueCartsCount = aggregated.cart_adds;
          
          if (__DEV__) {
            console.log("⚠️ Funil de Vendas: Eventos brutos não disponíveis, usando dados agregados:", {
              aggregatedCartAdds: aggregated.cart_adds,
              uniqueCartsCount
            });
          }
        }

        const funnelCounts = {
          store_views: aggregated.store_views,
          product_views: aggregated.product_views,
          cart_adds: uniqueCartsCount,
          order_reviews: aggregated.order_reviews,
          sales_completed: aggregated.sales_count
        };

        // Calcular abandono de carrinho do período (para consistência com funil)
        // Usa exatamente os mesmos dados que o funil (uniqueCartsCount e aggregated.sales_count)
        const periodSales = aggregated.sales_count; // Mesma fonte que o funil usa
        const periodAbandonedCarts = Math.max(0, uniqueCartsCount - periodSales);
        const periodAbandonmentRate = uniqueCartsCount > 0 
          ? Math.min(100, Math.max(0, (periodAbandonedCarts / uniqueCartsCount) * 100))
          : 0;

        // Dados do abandono do período para consistência com funil
        const cart_abandonment_period = {
          total_unique_carts: uniqueCartsCount,
          total_sales: periodSales,
          abandoned_carts: periodAbandonedCarts,
          abandonment_rate: periodAbandonmentRate
        };

        const sales_funnel = {
          ...funnelCounts,
          funnel_percentages: {
            // Percentual de visitantes que viram produtos
            store_to_product: funnelCounts.store_views > 0 ? (funnelCounts.product_views / funnelCounts.store_views) * 100 : 0,
            // Percentual de visualizações de produto que viraram carrinho
            product_to_cart: funnelCounts.product_views > 0 ? (funnelCounts.cart_adds / funnelCounts.product_views) * 100 : 0,
            // Percentual de carrinhos que chegaram à revisão
            cart_to_review: funnelCounts.cart_adds > 0 ? (funnelCounts.order_reviews / funnelCounts.cart_adds) * 100 : 0,
            // Percentual de revisões que viraram venda
            review_to_sale: funnelCounts.order_reviews > 0 ? (funnelCounts.sales_completed / funnelCounts.order_reviews) * 100 : 0
          }
        };

        // ===== ANÁLISE POR CATEGORIA =====

        // Buscar TODOS os produtos ATIVOS do vendedor (incluindo os sem categoria)
        const { data: categoryProducts } = await supabase
          .from('products')
          .select(`
            id,
            category_id,
            product_categories(name)
          `)
          .eq('seller_id', sellerProfileId)
          .eq('status', 'ACTIVE'); // Apenas produtos ativos

        // Criar mapa de produtos para busca rápida
        const productMap = new Map<string, any>();
        categoryProducts?.forEach(product => {
          productMap.set(product.id, product);
        });

        // Buscar vendas de orders (fonte mais confiável)
        const { data: categoryOrders } = await supabase
          .from('orders')
          .select(`
            id,
            total_amount,
            created_at,
            order_items!inner(
              product_id,
              quantity,
              unit_price
            )
          `)
          .eq('seller_id', sellerProfileId)
          .in('status', ['PAYMENT_CONFIRMED', 'IN_PRODUCTION', 'READY_TO_SHIP', 'SHIPPED', 'DELIVERED', 'COMPLETED'])
          .gte('created_at', startDate.toISOString());

        // Também buscar eventos de venda como fallback
        const { data: salesEvents } = await supabase
          .from('analytics_events')
          .select('product_id, event_data, created_at')
          .eq('seller_id', sellerId)
          .eq('event_type', 'sale')
          .gte('created_at', startDate.toISOString());

        // Buscar eventos de visualização de produtos - FILTRADOS PELO PERÍODO
        // endDateStr já foi declarado acima, usar diretamente endDate.toISOString()
        
        // DEBUG: Verificar quantos eventos existem no total (sem filtro de período) para debug
        const { count: totalViewEventsCount } = await supabase
          .from('analytics_events')
          .select('*', { count: 'exact', head: true })
          .eq('seller_id', sellerId)
          .eq('event_type', 'product_view');
        
        const { data: viewEvents, error: viewEventsError } = await supabase
          .from('analytics_events')
          .select('product_id, event_data, created_at')
          .eq('seller_id', sellerId)
          .eq('event_type', 'product_view')
          .gte('created_at', startDate.toISOString())
          .lte('created_at', endDate.toISOString());

        // Buscar eventos de adição ao carrinho - FILTRADOS PELO PERÍODO
        const { count: totalCartEventsCount } = await supabase
          .from('analytics_events')
          .select('*', { count: 'exact', head: true })
          .eq('seller_id', sellerId)
          .eq('event_type', 'cart_add');
        
        const { data: cartAddEvents, error: cartAddEventsError } = await supabase
          .from('analytics_events')
          .select('product_id, event_data, created_at')
          .eq('seller_id', sellerId)
          .eq('event_type', 'cart_add')
          .gte('created_at', startDate.toISOString())
          .lte('created_at', endDate.toISOString());

        if (__DEV__) {
          console.log("🔍 CATEGORY ANALYSIS - Busca de eventos:", {
            period,
            days,
            startDate: startDate.toISOString(),
            startDateFormatted: startDateStr,
            endDate: endDateStr,
            sellerId,
            sellerProfileId,
            totalViewEventsInDB: totalViewEventsCount || 0,
            viewEventsInPeriod: viewEvents?.length || 0,
            viewEventsError: viewEventsError?.message,
            totalCartEventsInDB: totalCartEventsCount || 0,
            cartAddEventsInPeriod: cartAddEvents?.length || 0,
            cartAddEventsError: cartAddEventsError?.message,
            ordersCount: categoryOrders?.length || 0,
            aggregatedProductViews: aggregated.product_views,
            aggregatedCartAdds: aggregated.cart_adds,
            note: "Comparando eventos no DB vs período vs dados agregados"
          });
          
          if (viewEventsError) {
            console.error("❌ Erro ao buscar eventos de visualização:", viewEventsError);
          }
          if (cartAddEventsError) {
            console.error("❌ Erro ao buscar eventos de cart_add:", cartAddEventsError);
          }
          
          // Log adicional: verificar alguns eventos para debug
          if (viewEvents && viewEvents.length > 0) {
            console.log("📋 Exemplo de eventos de view encontrados (primeiros 3):", viewEvents.slice(0, 3));
          }
          if (cartAddEvents && cartAddEvents.length > 0) {
            console.log("📋 Exemplo de eventos de cart_add encontrados (primeiros 3):", cartAddEvents.slice(0, 3));
          }
        }

        const categoryAggregated: { [key: string]: { revenue: number; sales: number; views: number; cart_adds: number; } } = {};
        
        // Função auxiliar para obter nome da categoria
        const getCategoryName = (product: any, productId?: string): string => {
          if (!product) {
            if (__DEV__ && productId) {
              console.warn(`⚠️ Produto ${productId} não encontrado no mapa de produtos`);
            }
            return 'Sem categoria';
          }
          
          const category = product.product_categories;
          
          // Debug: identificar produtos sem categoria
          if (__DEV__ && productId && (!category || (Array.isArray(category) && category.length === 0) || (typeof category === 'object' && !category.name))) {
            console.warn(`⚠️ Produto sem categoria encontrado:`, {
              productId: productId || product.id,
              productName: product.name || 'N/A',
              categoryId: product.category_id,
              categoryData: category,
              productFull: product
            });
          }
          
          if (Array.isArray(category) && category.length > 0) {
            return category[0].name || 'Sem categoria';
          }
          if (category && typeof category === 'object' && category.name) {
            return category.name;
          }
          
          if (__DEV__ && productId) {
            console.warn(`⚠️ Categoria não encontrada para produto ${productId || product.id}:`, {
              categoryId: product.category_id,
              categoryData: category,
              productHasCategoryId: !!product.category_id
            });
          }
          
          return 'Sem categoria';
        };

        // Função auxiliar para garantir que a categoria existe no agregado
        const ensureCategory = (categoryName: string) => {
          if (!categoryAggregated[categoryName]) {
            categoryAggregated[categoryName] = { revenue: 0, sales: 0, views: 0, cart_adds: 0 };
          }
        };

        if (__DEV__) {
          console.log("📊 CATEGORY ANALYSIS - Orders found:", categoryOrders?.length || 0);
          console.log("📊 CATEGORY ANALYSIS - Sales events found:", salesEvents?.length || 0);
        }

        // Processar vendas de orders (prioridade)
        categoryOrders?.forEach(order => {
          const orderItems = Array.isArray(order.order_items) ? order.order_items : [order.order_items];
          
          orderItems.forEach((item: any) => {
            const productId = item.product_id;
            if (productId) {
              const product = productMap.get(productId);
              const categoryName = getCategoryName(product, productId);
              ensureCategory(categoryName);
              const itemTotal = (item.quantity || 1) * (item.unit_price || 0);
              categoryAggregated[categoryName].revenue += itemTotal;
              categoryAggregated[categoryName].sales += 1;
            }
          });
        });

        // Se não houver dados de orders, usar eventos como fallback
        if (categoryOrders?.length === 0 && salesEvents && salesEvents.length > 0) {
          salesEvents.forEach(event => {
            const productId = event.product_id || event.event_data?.product_id;
            if (productId) {
              const product = productMap.get(productId);
              const categoryName = getCategoryName(product, productId);
              ensureCategory(categoryName);
              categoryAggregated[categoryName].revenue += parseFloat(event.event_data?.total || '0');
              categoryAggregated[categoryName].sales += 1;
            }
          });
        }

        // Processar eventos de visualização
        if (viewEvents && viewEvents.length > 0) {
          viewEvents.forEach(event => {
            const productId = event.product_id || event.event_data?.product_id;
            if (productId) {
              const product = productMap.get(productId);
              const categoryName = getCategoryName(product, productId);
              ensureCategory(categoryName);
              categoryAggregated[categoryName].views += 1;
            }
          });
        } else {
          // Se não há eventos brutos (deletados após 7 dias), distribuir views agregadas proporcionalmente por categoria
          // Baseado nas vendas de cada categoria (melhor aproximação disponível)
          const totalCategoryRevenue = Object.values(categoryAggregated).reduce((sum, cat) => sum + cat.revenue, 0);
          if (totalCategoryRevenue > 0 && aggregated.product_views > 0) {
            Object.keys(categoryAggregated).forEach(categoryName => {
              const categoryRevenue = categoryAggregated[categoryName].revenue;
              const proportion = categoryRevenue / totalCategoryRevenue;
              categoryAggregated[categoryName].views = Math.round(aggregated.product_views * proportion);
            });
          }
          
          if (__DEV__) {
            console.log("⚠️ Category Performance: Eventos de visualização não disponíveis, distribuindo proporcionalmente");
          }
        }

        // Processar eventos de adição ao carrinho
        if (cartAddEvents && cartAddEvents.length > 0) {
          cartAddEvents.forEach(event => {
            const productId = event.product_id || event.event_data?.product_id;
            if (productId) {
              const product = productMap.get(productId);
              const categoryName = getCategoryName(product, productId);
              ensureCategory(categoryName);
              categoryAggregated[categoryName].cart_adds += 1;
            }
          });
        } else {
          // Se não há eventos brutos (deletados após 7 dias), distribuir cart_adds agregados proporcionalmente por categoria
          // Baseado nas vendas de cada categoria (melhor aproximação disponível)
          const totalCategoryRevenue = Object.values(categoryAggregated).reduce((sum, cat) => sum + cat.revenue, 0);
          if (totalCategoryRevenue > 0 && aggregated.cart_adds > 0) {
            Object.keys(categoryAggregated).forEach(categoryName => {
              const categoryRevenue = categoryAggregated[categoryName].revenue;
              const proportion = categoryRevenue / totalCategoryRevenue;
              categoryAggregated[categoryName].cart_adds = Math.round(aggregated.cart_adds * proportion);
            });
          }
          
          if (__DEV__) {
            console.log("⚠️ Category Performance: Eventos de cart_add não disponíveis, distribuindo proporcionalmente");
          }
        }

        // Validação: Verificar se a soma bate com os totais
        const totalViewsFromEvents = viewEvents?.length || 0;
        const totalCartAddsFromEvents = cartAddEvents?.length || 0;
        const totalViewsByCategory = Object.values(categoryAggregated).reduce((sum, cat) => sum + cat.views, 0);
        const totalCartAddsByCategory = Object.values(categoryAggregated).reduce((sum, cat) => sum + cat.cart_adds, 0);
        
        // Contar eventos com e sem product_id válido
        const viewsWithProductId = viewEvents?.filter(e => e.product_id || e.event_data?.product_id).length || 0;
        const viewsWithoutProductId = totalViewsFromEvents - viewsWithProductId;
        const cartAddsWithProductId = cartAddEvents?.filter(e => e.product_id || e.event_data?.product_id).length || 0;
        const cartAddsWithoutProductId = totalCartAddsFromEvents - cartAddsWithProductId;

        if (__DEV__) {
          console.log("===========================================");
          console.log("📊 CATEGORY ANALYSIS - VALIDAÇÃO");
          console.log("===========================================");
          console.log("📊 Total de eventos de visualização encontrados:", totalViewsFromEvents);
          console.log("📊 Total de visualizações contabilizadas por categoria:", totalViewsByCategory);
          console.log("📊 Visualizações com product_id válido:", viewsWithProductId);
          console.log("📊 Visualizações SEM product_id:", viewsWithoutProductId);
          console.log("📊 Total agregado de product_views (analytics_daily_metrics):", aggregated.product_views);
          console.log("---");
          console.log("📊 Total de eventos de cart_add encontrados:", totalCartAddsFromEvents);
          console.log("📊 Total de cart_adds contabilizados por categoria:", totalCartAddsByCategory);
          console.log("📊 Cart_adds com product_id válido:", cartAddsWithProductId);
          console.log("📊 Cart_adds SEM product_id:", cartAddsWithoutProductId);
          console.log("📊 Total agregado de cart_adds (analytics_daily_metrics):", aggregated.cart_adds);
          console.log("---");
          console.log("📊 Dados agregados por categoria:", categoryAggregated);
          console.log("===========================================");
          
          if (totalViewsFromEvents !== totalViewsByCategory) {
            const diff = totalViewsFromEvents - totalViewsByCategory;
            console.warn(`⚠️ DISCREPÂNCIA ENCONTRADA em views: ${diff} eventos não foram contabilizados`);
            console.warn("⚠️ Possíveis causas: eventos sem product_id ou produtos deletados");
          } else {
            console.log("✅ Validação OK: Total de eventos de view bate com soma por categoria");
          }
          
          if (totalCartAddsFromEvents !== totalCartAddsByCategory) {
            const diff = totalCartAddsFromEvents - totalCartAddsByCategory;
            console.warn(`⚠️ DISCREPÂNCIA ENCONTRADA em cart_adds: ${diff} eventos não foram contabilizados`);
            console.warn("⚠️ Possíveis causas: eventos sem product_id ou produtos deletados");
          } else {
            console.log("✅ Validação OK: Total de eventos de cart_add bate com soma por categoria");
          }
          
          // Comparar com dados agregados (podem ter diferença por causa de timing/sincronização)
          if (Math.abs(aggregated.product_views - totalViewsFromEvents) > 5) {
            console.warn(`⚠️ Diferença entre analytics_daily_metrics (${aggregated.product_views}) e eventos brutos (${totalViewsFromEvents})`);
            console.warn("⚠️ Isso pode ser normal se houver delay na agregação diária ou produtos deletados");
          }
          
          if (Math.abs(aggregated.cart_adds - totalCartAddsFromEvents) > 5) {
            console.warn(`⚠️ Diferença entre analytics_daily_metrics (${aggregated.cart_adds}) e eventos brutos (${totalCartAddsFromEvents})`);
            console.warn("⚠️ Isso pode ser normal se houver delay na agregação diária ou produtos deletados");
          }
        }

        // Incluir TODAS as categorias que têm pelo menos um produto ATIVO
        // Criar conjunto de categorias únicas de produtos ativos
        const activeCategories = new Set<string>();
        const productsWithoutCategory: any[] = [];
        
        categoryProducts?.forEach(product => {
          const categoryName = getCategoryName(product, product.id);
          activeCategories.add(categoryName);
          
          // Coletar produtos sem categoria para debug
          if (categoryName === 'Sem categoria') {
            productsWithoutCategory.push({
              id: product.id,
              category_id: product.category_id,
              product_categories: product.product_categories
            });
          }
        });

        if (__DEV__ && productsWithoutCategory.length > 0) {
          console.warn(`⚠️ PRODUTOS SEM CATEGORIA ENCONTRADOS:`, productsWithoutCategory);
          console.warn(`⚠️ Total de produtos sem categoria: ${productsWithoutCategory.length}`);
        }

        // Garantir que todas as categorias com produtos ativos estejam no agregado
        activeCategories.forEach(categoryName => {
          if (!categoryAggregated[categoryName]) {
            categoryAggregated[categoryName] = { revenue: 0, sales: 0, views: 0, cart_adds: 0 };
          }
        });

        // Mapear todas as categorias (incluindo as que têm métricas zeradas, mas têm produtos ativos)
        const category_performance = Object.entries(categoryAggregated)
          .map(([category, data]) => {
            const avg_ticket = data.sales > 0 ? data.revenue / data.sales : 0;
            const upsell_potential = avg_ticket > 0 ? ((avg_ticket - avg_ticket) / avg_ticket) * 100 : 0; // Placeholder
            return {
              category,
              avg_ticket: Math.round(avg_ticket * 100) / 100,
              revenue: data.revenue,
              sales_count: data.sales,
              views: data.views,
              cart_adds: data.cart_adds,
              upsell_potential: Math.round(upsell_potential * 100) / 100
            };
          })
          .sort((a, b) => {
            // Ordenar por receita (maior primeiro) como padrão
            // Se receita for igual, ordenar por views
            if (b.revenue !== a.revenue) {
              return b.revenue - a.revenue;
            }
            return b.views - a.views;
          });

        // ===== RECEITA RECORRENTE =====

        // Calcular receita de clientes fiéis usando orders (fonte mais confiável)
        const loyal_customers_revenue = Object.entries(customerCounts)
          .filter(([_, count]) => count > 1)
          .reduce((sum, [customerId, _]) => {
            // Buscar receita de orders para este cliente recorrente
            const customerOrders = ordersData?.filter(order => order.user_id === customerId) || [];
            const customerRevenue = customerOrders.reduce((customerSum, order) => {
              return customerSum + (parseFloat(String(order.total_amount || 0)) || 0);
            }, 0);
            
            // Se não houver receita em orders, usar analytics_events como fallback
            if (customerRevenue === 0) {
              const customerSales = allSales?.filter(sale => sale.event_data?.user_id === customerId) || [];
              return sum + customerSales.reduce((customerSum, sale) => customerSum + (parseFloat(sale.event_data?.total || '0') || 0), 0);
            }
            
            return sum + customerRevenue;
          }, 0);

        // Calcular receita total desde a abertura da loja para o percentual (buscar de orders diretamente)
        const { data: allTimeOrdersForRevenue } = await supabase
          .from('orders')
          .select('total_amount')
          .eq('seller_id', sellerProfileId)
          .in('status', ['PAYMENT_CONFIRMED', 'IN_PRODUCTION', 'READY_TO_SHIP', 'SHIPPED', 'DELIVERED', 'COMPLETED'])
          .gte('created_at', storeStartDate.toISOString());

        const totalRevenueSinceStart = allTimeOrdersForRevenue?.reduce((sum, order) => sum + parseFloat(String(order.total_amount || 0)), 0) || 0;

        const loyal_customers_percentage = totalRevenueSinceStart > 0 
          ? (loyal_customers_revenue / totalRevenueSinceStart) * 100 
          : 0;

        // ===== VALOR EM ESTOQUE TOTAL =====
        
        // Função para calcular preço final considerando desconto ativo
        const calculateFinalPrice = (
          price: number,
          salePrice: number | null,
          discountType: string | null,
          discountValue: number | null,
          discountValidUntil: string | null
        ): number => {
          // Se tem sale_price, usar ele (já considera desconto aplicado)
          if (salePrice && salePrice > 0) {
            return salePrice;
          }
          
          // Se tem desconto ativo, calcular preço com desconto
          if (discountType && discountValue && discountValue > 0) {
            const now = new Date();
            const validUntil = discountValidUntil ? new Date(discountValidUntil) : null;
            
            // Verificar se desconto ainda é válido
            if (!validUntil || validUntil >= now) {
              if (discountType === 'percentage') {
                return price * (1 - discountValue / 100);
              } else if (discountType === 'fixed_amount') {
                return Math.max(0, price - discountValue);
              }
            }
          }
          
          // Caso contrário, usar preço original
          return price || 0;
        };
        
        // Buscar primeiro os produtos ativos do vendedor com campos de desconto
        const { data: activeProducts } = await supabase
          .from('products')
          .select('id, price, sale_price, discount_type, discount_value, discount_valid_until')
          .eq('seller_id', sellerProfileId)
          .eq('status', 'ACTIVE');

        const activeProductIds = activeProducts?.map(p => p.id) || [];
        
        // Buscar estoque dos produtos ativos
        const { data: inventoryData } = await supabase
          .from('product_inventory')
          .select('quantity, product_id')
          .in('product_id', activeProductIds)
          .eq('is_active', true)
          .gt('quantity', 0);

        // Criar mapa de preços finais por produto (considerando descontos)
        const productPriceMap = new Map<string, number>();
        activeProducts?.forEach(product => {
          const finalPrice = calculateFinalPrice(
            product.price || 0,
            product.sale_price,
            product.discount_type,
            product.discount_value,
            product.discount_valid_until
          );
          productPriceMap.set(product.id, finalPrice);
        });

        // Calcular valor total em estoque
        const total_stock_value = inventoryData?.reduce((sum, item) => {
          const price = productPriceMap.get(item.product_id) || 0;
          return sum + (item.quantity * price);
        }, 0) || 0;

        // ===== PEDIDOS CANCELADOS =====
        
        // Total de pedidos (excluindo PENDING_PAYMENT)
        const { count: totalOrdersCount } = await supabase
          .from('orders')
          .select('*', { count: 'exact', head: true })
          .eq('seller_id', sellerProfileId)
          .gte('created_at', storeStartDate.toISOString())
          .in('status', ['PAYMENT_CONFIRMED', 'IN_PRODUCTION', 'READY_TO_SHIP', 'SHIPPED', 'DELIVERED', 'COMPLETED', 'CANCELLED']);

        // Pedidos cancelados
        const { count: cancelledOrdersCount } = await supabase
          .from('orders')
          .select('*', { count: 'exact', head: true })
          .eq('seller_id', sellerProfileId)
          .gte('created_at', storeStartDate.toISOString())
          .eq('status', 'CANCELLED');

        const cancelled_orders_count = cancelledOrdersCount || 0;
        const totalOrdersForCancellation = totalOrdersCount || 0;
        const cancelled_orders_percentage = totalOrdersForCancellation > 0 
          ? (cancelled_orders_count / totalOrdersForCancellation) * 100 
          : 0;

        // ===== DEVOLUÇÕES =====
        
        // Total de vendas entregues (DELIVERED ou COMPLETED)
        const { count: totalSalesCount } = await supabase
          .from('orders')
          .select('*', { count: 'exact', head: true })
          .eq('seller_id', sellerProfileId)
          .gte('created_at', storeStartDate.toISOString())
          .in('status', ['DELIVERED', 'COMPLETED']);

        // Devoluções (status = REFUNDED OU payment_status = REFUNDED/PARTIALLY_REFUNDED)
        const { data: refundedOrdersData } = await supabase
          .from('orders')
          .select('id')
          .eq('seller_id', sellerProfileId)
          .gte('created_at', storeStartDate.toISOString())
          .or('status.eq.REFUNDED,payment_status.eq.REFUNDED,payment_status.eq.PARTIALLY_REFUNDED');

        const refunded_orders_count = refundedOrdersData?.length || 0;
        const totalSalesForRefunds = totalSalesCount || 0;
        const refunded_orders_percentage = totalSalesForRefunds > 0 
          ? (refunded_orders_count / totalSalesForRefunds) * 100 
          : 0;

        // ===== COMPARATIVO DE PERÍODOS =====

        const previousStartDate = new Date(startDate);
        previousStartDate.setDate(previousStartDate.getDate() - days);
        previousStartDate.setHours(0, 0, 0, 0);

        
        // ===== BUSCAR DADOS DO PERÍODO ANTERIOR DIRETAMENTE DAS FONTES =====
        let previousAggregated = {
          product_views: 0,
          store_views: 0,
          sales_count: 0,
          sales_revenue: 0,
          conversion_rate: 0,
          avg_ticket: 0,
          customer_rating: 0,
          pending_balance: 0
        };

        // 1. BUSCAR PRODUCT_VIEWS do período anterior (analytics_product_metrics + eventos brutos)
        const previousStartDateStr = previousStartDate.toISOString().split('T')[0];
        const previousEndDateStr = startDate.toISOString().split('T')[0];
        
        const { data: previousProductMetrics } = await supabase
          .from('analytics_product_metrics')
          .select('views')
          .eq('seller_id', sellerId)
          .gte('date', previousStartDateStr)
          .lt('date', previousEndDateStr);
        
        const previousViewsFromMetrics = previousProductMetrics?.reduce((sum, m) => sum + (m.views || 0), 0) || 0;
        
        const { data: previousRawViews } = await supabase
          .from('analytics_events')
          .select('id')
          .eq('seller_id', sellerId)
          .eq('event_type', 'product_view')
          .gte('created_at', previousStartDate.toISOString())
          .lt('created_at', startDate.toISOString());
        
        previousAggregated.product_views = Math.max(previousViewsFromMetrics, previousRawViews?.length || 0);

        // 2. BUSCAR STORE_VIEWS do período anterior
        const { data: previousStoreViews } = await supabase
          .from('analytics_events')
          .select('id')
          .eq('seller_id', sellerId)
          .eq('event_type', 'store_view')
          .gte('created_at', previousStartDate.toISOString())
          .lt('created_at', startDate.toISOString());
        
        previousAggregated.store_views = previousStoreViews?.length || 0;

        // 3. BUSCAR SALES do período anterior (orders)
        const { data: previousOrders } = await supabase
          .from('orders')
          .select('id, total_amount')
          .eq('seller_id', sellerProfileId)
          .in('status', ['PAYMENT_CONFIRMED', 'IN_PRODUCTION', 'READY_TO_SHIP', 'SHIPPED', 'DELIVERED', 'COMPLETED'])
          .gte('created_at', previousStartDate.toISOString())
          .lt('created_at', startDate.toISOString());
        
        previousAggregated.sales_count = previousOrders?.length || 0;
        previousAggregated.sales_revenue = previousOrders?.reduce((sum, order) => sum + parseFloat(String(order.total_amount || 0)), 0) || 0;

        const previousTotalViews = previousAggregated.product_views + previousAggregated.store_views;
        previousAggregated.conversion_rate = previousTotalViews > 0 ? (previousAggregated.sales_count / previousTotalViews) * 100 : 0;
        previousAggregated.avg_ticket = previousAggregated.sales_count > 0 ? previousAggregated.sales_revenue / previousAggregated.sales_count : 0;

        const currentPeriod = {
          product_views: aggregated.product_views,
          store_views: aggregated.store_views,
          sales_count: aggregated.sales_count,
          sales_revenue: aggregated.sales_revenue,
          conversion_rate: Math.round(conversion_rate * 100) / 100,
          avg_ticket: Math.round(avg_ticket * 100) / 100,
          customer_rating: Math.round(avg_customer_rating * 100) / 100,
          pending_balance: aggregated.pending_balance
        };

        const growth_percentage = previousAggregated.sales_revenue > 0 
          ? ((aggregated.sales_revenue - previousAggregated.sales_revenue) / previousAggregated.sales_revenue) * 100 
          : 0;

        // ===== DEVOLUÇÕES (PLACEHOLDER) =====

        const return_rate = 0; // TODO: Implementar quando tivermos dados de devolução
        const return_analysis: any[] = []; // TODO: Implementar quando tivermos dados de devolução

        // ===== INSIGHTS AUTOMÁTICOS =====

        const insights = [];
        
        if (conversion_rate < 2) {
          insights.push({
            id: 'low_conversion',
            type: 'alert' as const,
            title: 'Taxa de conversão baixa',
            description: `Sua taxa de conversão está em ${conversion_rate.toFixed(1)}%, abaixo da média recomendada de 2%.`,
            priority: 'high' as const,
            category: 'conversion',
            is_actionable: true,
            action_url: '/seller-dashboard/products'
          });
        }

        if (cart_abandonment > 70) {
          insights.push({
            id: 'high_abandonment',
            type: 'alert' as const,
            title: 'Muitos carrinhos abandonados',
            description: `${cart_abandonment.toFixed(1)}% dos carrinhos são abandonados. Considere adicionar frete grátis ou desconto.`,
            priority: 'high' as const,
            category: 'conversion',
            is_actionable: true,
            action_url: '/seller-dashboard/products'
          });
        }

        if (churn_rate > 30) {
          insights.push({
            id: 'high_churn',
            type: 'alert' as const,
            title: 'Alto índice de churn',
            description: `${churn_rate.toFixed(1)}% dos clientes não voltaram a comprar. Foque na retenção.`,
            priority: 'critical' as const,
            category: 'retention',
            is_actionable: true,
            action_url: '/seller-dashboard/products'
          });
        }

        if (sales_funnel.funnel_percentages.store_to_product < 50) {
          insights.push({
            id: 'low_product_views',
            type: 'recommendation' as const,
            title: 'Produtos não chamam atenção',
            description: `Apenas ${sales_funnel.funnel_percentages.store_to_product.toFixed(1)}% dos visitantes clicam em produtos. Melhore imagens e títulos.`,
            priority: 'medium' as const,
            category: 'funnel',
            is_actionable: true,
            action_url: '/seller-dashboard/products'
          });
        }

        if (sales_funnel.funnel_percentages.product_to_cart < 40) {
          insights.push({
            id: 'low_cart_adds',
            type: 'recommendation' as const,
            title: 'Página do produto não convence',
            description: `Apenas ${sales_funnel.funnel_percentages.product_to_cart.toFixed(1)}% dos que veem produtos adicionam ao carrinho. Melhore descrições e reviews.`,
            priority: 'medium' as const,
            category: 'funnel',
            is_actionable: true,
            action_url: '/seller-dashboard/products'
          });
        }

        if (sales_funnel.funnel_percentages.cart_to_review < 30) {
          insights.push({
            id: 'low_order_reviews',
            type: 'recommendation' as const,
            title: 'Carrinho não motiva compra',
            description: `Apenas ${sales_funnel.funnel_percentages.cart_to_review.toFixed(1)}% dos carrinhos chegam à revisão. Adicione frete grátis ou desconto.`,
            priority: 'medium' as const,
            category: 'funnel',
            is_actionable: true,
            action_url: '/seller-dashboard/products'
          });
        }

        if (sales_funnel.funnel_percentages.review_to_sale < 20) {
          insights.push({
            id: 'low_sales_completion',
            type: 'alert' as const,
            title: 'Checkout muito complexo',
            description: `Apenas ${sales_funnel.funnel_percentages.review_to_sale.toFixed(1)}% das revisões viram vendas. Simplifique o checkout.`,
            priority: 'high' as const,
            category: 'funnel',
            is_actionable: true,
            action_url: '/seller-dashboard/products'
          });
        }

        // ===== EXPORTAÇÃO DE DADOS (PLACEHOLDER) =====

        const export_data = {
          csv_url: undefined, // TODO: Implementar geração de CSV
          excel_url: undefined, // TODO: Implementar geração de Excel
          pdf_url: undefined, // TODO: Implementar geração de PDF
          last_exported: new Date().toISOString()
        };

        // ===== TODOS OS PRODUTOS ATIVOS (para seção "Produtos Mais Vendidos") =====
        
        // Buscar todos os produtos ativos com imagens e categorias
        const { data: allActiveProducts, error: allProductsError } = await supabase
          .from('products')
          .select(`
            id,
            name,
            category_id,
            categories:category_id(
              id,
              name
            ),
            product_images(
              id,
              image,
              is_primary,
              order
            )
          `)
          .eq('seller_id', sellerProfileId)
          .eq('status', 'ACTIVE');

        if (allProductsError && __DEV__) {
          console.warn("⚠️ Erro ao buscar produtos ativos:", allProductsError);
        }

        // ===== BUSCAR DADOS DE analytics_product_metrics (FONTE PRINCIPAL) =====
        // Esta é a fonte principal porque:
        // 1. Dados agregados (não inflados)
        // 2. Tem product_id (permite buscar por produto)
        // 3. Histórico preservado (não deletado)
        // 4. Populado automaticamente por trigger quando eventos são criados
        
        // startDateStr e endDateStr já foram declarados acima, reutilizar
        const endDateStrFormatted = endDateStr;
        
        // Buscar dados agregados de analytics_product_metrics
        const { data: productMetricsAll, error: productMetricsError } = await supabase
          .from('analytics_product_metrics')
          .select('product_id, views, sales, revenue, date')
          .eq('seller_id', sellerId) // Usar sellerId (user.id)
          .gte('date', startDateStr)
          .lte('date', endDateStrFormatted)
          .order('date', { ascending: false });

        if (productMetricsError && __DEV__) {
          console.warn("⚠️ Erro ao buscar analytics_product_metrics:", productMetricsError);
        }

        if (__DEV__) {
          console.log("🔍 DEBUG - Analytics de produtos (analytics_product_metrics):", {
            totalMetrics: productMetricsAll?.length || 0,
            startDate: startDateStr,
            endDate: endDateStrFormatted,
            sampleMetrics: productMetricsAll?.slice(0, 3)
          });
        }

        // Agregar analytics por produto (soma de todos os dias do período)
        const productAnalyticsMap: { [key: string]: { views: number; sales: number; revenue: number } } = {};
        
        productMetricsAll?.forEach(metric => {
          if (metric.product_id) {
            if (!productAnalyticsMap[metric.product_id]) {
              productAnalyticsMap[metric.product_id] = { views: 0, sales: 0, revenue: 0 };
            }
            productAnalyticsMap[metric.product_id].views += metric.views || 0;
            productAnalyticsMap[metric.product_id].sales += metric.sales || 0;
            productAnalyticsMap[metric.product_id].revenue += parseFloat(String(metric.revenue || 0));
          }
        });

        if (__DEV__) {
          console.log("🔍 DEBUG - Analytics agregados por produto (analytics_product_metrics):", {
            totalProductsWithData: Object.keys(productAnalyticsMap).length,
            sampleData: Object.entries(productAnalyticsMap).slice(0, 3)
          });
        }

        // ===== COMPLEMENTAR COM EVENTOS BRUTOS (SEMPRE BUSCAR) =====
        // Buscar eventos brutos para:
        // 1. Garantir que eventos muito recentes (últimas horas) sejam incluídos
        // 2. Complementar dados que podem não ter sido processados pelo trigger ainda
        // 3. Garantir que não perdemos dados por qualquer motivo
        
        // Buscar views de eventos brutos do período
        const { data: viewEventsInPeriod, error: viewEventsErrorRaw } = await supabase
          .from('analytics_events')
          .select('product_id, created_at')
          .eq('seller_id', sellerId)
          .eq('event_type', 'product_view')
          .gte('created_at', startDate.toISOString())
          .lte('created_at', endDate.toISOString());

        if (viewEventsErrorRaw && __DEV__) {
          console.warn("⚠️ Erro ao buscar eventos brutos de product_view:", viewEventsErrorRaw);
        }

        // Contar views por produto dos eventos brutos
        const rawEventsCount: { [key: string]: number } = {};
        viewEventsInPeriod?.forEach(event => {
          if (event.product_id) {
            rawEventsCount[event.product_id] = (rawEventsCount[event.product_id] || 0) + 1;
          }
        });

        if (__DEV__) {
          console.log("🔍 DEBUG - Eventos brutos de product_view:", {
            totalEvents: viewEventsInPeriod?.length || 0,
            productsWithEvents: Object.keys(rawEventsCount).length,
            sampleData: Object.entries(rawEventsCount).slice(0, 3)
          });
        }

        // Combinar dados: usar analytics_product_metrics como base, mas usar eventos brutos se for maior
        // Isso garante que eventos muito recentes (não processados pelo trigger) sejam incluídos
        Object.keys(rawEventsCount).forEach(productId => {
          if (!productAnalyticsMap[productId]) {
            productAnalyticsMap[productId] = { views: 0, sales: 0, revenue: 0 };
          }
          // Usar o maior valor entre agregado e eventos brutos (evita perder dados recentes)
          const aggregatedViews = productAnalyticsMap[productId].views;
          const rawViews = rawEventsCount[productId];
          productAnalyticsMap[productId].views = Math.max(aggregatedViews, rawViews);
        });

        // ===== BUSCAR VENDAS DE ORDERS (FONTE MAIS CONFIÁVEL PARA VENDAS) =====
        // Sempre buscar de orders para garantir vendas corretas
        const { data: ordersInPeriod, error: ordersError } = await supabase
          .from('orders')
          .select(`
            id,
            created_at,
            items:order_items(
              product_id,
              quantity,
              total_price
            )
          `)
          .eq('seller_id', sellerProfileId)
          .in('status', ['PAYMENT_CONFIRMED', 'IN_PRODUCTION', 'READY_TO_SHIP', 'SHIPPED', 'DELIVERED', 'COMPLETED'])
          .gte('created_at', startDate.toISOString())
          .lte('created_at', endDate.toISOString());

        if (ordersError && __DEV__) {
          console.warn("⚠️ Erro ao buscar orders:", ordersError);
        }

        // Agregar vendas por produto das orders (sempre usar orders como fonte de verdade para vendas)
        ordersInPeriod?.forEach(order => {
          order.items?.forEach((item: any) => {
            if (item.product_id) {
              if (!productAnalyticsMap[item.product_id]) {
                productAnalyticsMap[item.product_id] = { views: 0, sales: 0, revenue: 0 };
              }
              productAnalyticsMap[item.product_id].sales += item.quantity || 0;
              productAnalyticsMap[item.product_id].revenue += parseFloat(item.total_price || 0);
            }
          });
        });

        if (__DEV__) {
          console.log("🔍 DEBUG - Dados finais combinados:", {
            totalOrders: ordersInPeriod?.length || 0,
            totalViewEvents: viewEventsInPeriod?.length || 0,
            productsWithData: Object.keys(productAnalyticsMap).length,
            sampleData: Object.entries(productAnalyticsMap).slice(0, 3)
          });
        }

        // Construir lista de todos os produtos ativos com dados
        const all_products = (allActiveProducts || []).map(product => {
          const analytics = productAnalyticsMap[product.id] || { views: 0, sales: 0, revenue: 0 };
          
          // Usar dados de analytics_product_metrics (já agregados, não inflados)
          const finalViews = analytics.views;
          
          // Pegar imagem principal
          const primaryImage = product.product_images?.find(img => img.is_primary) || 
                               product.product_images?.sort((a, b) => (a.order || 0) - (b.order || 0))[0] ||
                               product.product_images?.[0];
          
          const conversion_rate = finalViews > 0 ? (analytics.sales / finalViews) * 100 : 0;

          return {
            product_id: product.id,
            name: product.name,
            image_url: primaryImage?.image || null,
            category_id: product.category_id || null,
            category_name: (product.categories && (Array.isArray(product.categories) ? product.categories[0]?.name : (product.categories as any)?.name)) || null,
            views: finalViews,
            sales: analytics.sales,
            revenue: analytics.revenue,
            conversion_rate: Math.round(conversion_rate * 100) / 100
          };
        });

        if (__DEV__) {
          const productsWithSales = all_products.filter(p => p.sales > 0 || p.revenue > 0);
          console.log("🔍 DEBUG - Produtos finais:", {
            totalProducts: all_products.length,
            productsWithSales: productsWithSales.length,
            sampleProducts: all_products.slice(0, 3).map(p => ({
              name: p.name,
              sales: p.sales,
              revenue: p.revenue,
              views: p.views
            }))
          });
        }

        // Buscar lista de categorias únicas com produtos ativos
        const categoryMap = new Map<string, string>();
        all_products.forEach(product => {
          if (product.category_id && product.category_name) {
            categoryMap.set(product.category_id, product.category_name);
          }
        });

        const product_categories = Array.from(categoryMap.entries()).map(([id, name]) => ({
          id,
          name
        }));

        if (__DEV__) {
          console.log("✅ Todos os produtos ativos:", all_products.length);
          console.log("✅ Categorias únicas:", product_categories.length);
        }

        // ===== RESULTADO FINAL =====

        const result: SellerAnalyticsPro = {
          // Métricas FREE
          product_views: aggregated.product_views,
          store_views: aggregated.store_views,
          sales_count: aggregated.sales_count,
          sales_revenue: aggregated.sales_revenue,
          order_reviews: aggregated.order_reviews,
          conversion_rate: Math.round(conversion_rate * 100) / 100,
          avg_ticket: Math.round(avg_ticket * 100) / 100,
          customer_rating: Math.round(avg_customer_rating * 100) / 100,
          pending_balance: aggregated.pending_balance,

          // Analytics avançadas
          cart_abandonment: Math.round(cart_abandonment * 100) / 100,
          cart_abandonment_data: cart_abandonment_data,
          cart_abandonment_period: cart_abandonment_period,
          repeat_customers: Math.round(repeat_customers * 100) / 100,
          repeat_customers_count: repeatCustomers,
          total_customers: totalCustomers,
          churn_rate: Math.round(churn_rate * 100) / 100,

          // Produtos top
          top_products: top_products.slice(0, 10), // Top 10 produtos
          product_conversion_rates: product_conversion_rates.slice(0, 20), // Top 20 produtos
          
          // Todos os produtos ativos (para seção "Produtos Mais Vendidos")
          all_products: all_products,
          product_categories: product_categories,

          // Horários de pico
          peak_hours: peak_hours.slice(0, 24), // Todas as 24 horas

          // Funil de vendas
          sales_funnel: {
            ...sales_funnel,
            funnel_percentages: {
              store_to_product: Math.round(sales_funnel.funnel_percentages.store_to_product * 100) / 100,
              product_to_cart: Math.round(sales_funnel.funnel_percentages.product_to_cart * 100) / 100,
              cart_to_review: Math.round(sales_funnel.funnel_percentages.cart_to_review * 100) / 100,
              review_to_sale: Math.round(sales_funnel.funnel_percentages.review_to_sale * 100) / 100
            }
          },

          // Análise por categoria
          category_performance: category_performance.slice(0, 10), // Top 10 categorias

          // Receita recorrente
          loyal_customers_revenue: Math.round(loyal_customers_revenue * 100) / 100,
          loyal_customers_percentage: Math.round(loyal_customers_percentage * 100) / 100,

          // Analytics avançadas (novas)
          total_stock_value: Math.round(total_stock_value * 100) / 100,
          cancelled_orders_count: cancelled_orders_count,
          cancelled_orders_percentage: Math.round(cancelled_orders_percentage * 100) / 100,
          refunded_orders_count: refunded_orders_count,
          refunded_orders_percentage: Math.round(refunded_orders_percentage * 100) / 100,

          // Comparativo de períodos
          period_comparison: {
            current_period: currentPeriod,
            previous_period: previousAggregated,
            growth_percentage: Math.round(growth_percentage * 100) / 100,
            period_type: days <= 7 ? 'week' : days <= 30 ? 'month' : 'quarter'
          },

          // Devoluções
          return_rate: Math.round(return_rate * 100) / 100,
          return_analysis: return_analysis,

          // Insights automáticos
          insights: insights,

          // Períodos customizados (placeholder)
          custom_period_data: undefined,

          // Exportação
          export_data: export_data,
          
          // Data de abertura da loja
          store_created_at: sellerProfile.created_at,
          
          // Segmentação de clientes
          customer_segmentation: customer_segmentation
        };

        if (__DEV__) {
          console.log("✅ Analytics PRO calculadas:", result);
          console.log("✅ Dados de categoria:", result.category_performance);
          console.log("✅ Top produtos:", result.top_products);
        }

        return result;

      } catch (error) {
        if (__DEV__) {
          console.error("❌ Erro ao calcular analytics PRO:", error);
        }
        
        // Retornar dados vazios em caso de erro (não mockados)
        return {
          product_views: 0,
          store_views: 0,
          sales_count: 0,
          sales_revenue: 0,
          order_reviews: 0,
          conversion_rate: 0,
          avg_ticket: 0,
          customer_rating: 0,
          pending_balance: 0,
          cart_abandonment: 0,
          cart_abandonment_data: {
            total_unique_carts: 0,
            total_sales: 0,
            abandoned_carts: 0
          },
          cart_abandonment_period: {
            total_unique_carts: 0,
            total_sales: 0,
            abandoned_carts: 0,
            abandonment_rate: 0
          },
          repeat_customers: 0,
          repeat_customers_count: 0,
          total_customers: 0,
          churn_rate: 0,
          top_products: [],
          product_conversion_rates: [],
          all_products: [],
          product_categories: [],
          peak_hours: [],
          sales_funnel: {
            store_views: 0,
            product_views: 0,
            cart_adds: 0,
            order_reviews: 0,
            sales_completed: 0,
            funnel_percentages: {
              store_to_product: 0,
              product_to_cart: 0,
              cart_to_review: 0,
              review_to_sale: 0
            }
          },
          category_performance: [],
          loyal_customers_revenue: 0,
          loyal_customers_percentage: 0,
          total_stock_value: 0,
          cancelled_orders_count: 0,
          cancelled_orders_percentage: 0,
          refunded_orders_count: 0,
          refunded_orders_percentage: 0,
          period_comparison: {
            current_period: {
              product_views: 0,
              store_views: 0,
              sales_count: 0,
              sales_revenue: 0,
              conversion_rate: 0,
              avg_ticket: 0,
              customer_rating: 0,
              pending_balance: 0
            },
            previous_period: {
              product_views: 0,
              store_views: 0,
              sales_count: 0,
              sales_revenue: 0,
              conversion_rate: 0,
              avg_ticket: 0,
              customer_rating: 0,
              pending_balance: 0
            },
            growth_percentage: 0,
            period_type: 'month' as const
          },
          return_rate: 0,
          return_analysis: [],
          insights: [],
          export_data: {
            last_exported: new Date().toISOString()
          },
          store_created_at: new Date().toISOString(), // Fallback: data atual
          customer_segmentation: {
            ativo: { count: 0, percentage: 0, days_range: "0-60 dias", justification: "Compraram recentemente e estão engajados com a sua marca" },
            precisa_atencao: { count: 0, percentage: 0, days_range: "61-90 dias", justification: "Começando a esfriar, é um bom momento para reengajar" },
            em_risco: { count: 0, percentage: 0, days_range: "91-150 dias", justification: "Passou mais de uma temporada sem comprar. Esses clientes precisam de atenção" },
            dormente: { count: 0, percentage: 0, days_range: "151-270 dias", justification: "Faz tempo que não aparecem, precisam de um incentivo forte para trazê-los de volta" },
            inativo: { count: 0, percentage: 0, days_range: "270+ dias", justification: "Clientes que não compram há mais de 9 meses tem baixa probabilidade de retorno" }
          }
        };
      }
    },
    staleTime: 30 * 1000,
    gcTime: 2 * 60 * 1000,
    retry: 2,
    refetchOnWindowFocus: true,
    refetchOnMount: true,
    refetchInterval: 5 * 60 * 1000
  });
};
