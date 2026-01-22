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
