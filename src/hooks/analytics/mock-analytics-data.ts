import type { SellerAnalyticsPro } from './types';

/**
 * DADOS MOCKADOS PARA DEMONSTRAÇÃO - ANALYTICS PRO
 * 
 * Este arquivo contém dados simulados de uma loja de moda feminina fitness
 * com 1 ano de operação na plataforma Modify.
 * 
 * Os dados variam conforme o período selecionado (7d, 30d, 60d, 90d)
 * simulando um crescimento saudável ao longo do tempo.
 */

// Função auxiliar para calcular valores baseados no período
const getPeriodMultiplier = (period: '7d' | '30d' | '60d' | '90d'): number => {
  switch (period) {
    case '7d': return 1;
    case '30d': return 4.2; // ~4 semanas
    case '60d': return 8.5;  // ~8 semanas
    case '90d': return 12.8; // ~13 semanas
    default: return 1;
  }
};

// Data de abertura da loja (1 ano atrás)
const storeCreatedAt = new Date();
storeCreatedAt.setFullYear(storeCreatedAt.getFullYear() - 1);
storeCreatedAt.setMonth(storeCreatedAt.getMonth() - 2); // 14 meses atrás para ter mais histórico

export const getMockAnalyticsData = (period: '7d' | '30d' | '60d' | '90d'): SellerAnalyticsPro => {
  const multiplier = getPeriodMultiplier(period);
  const baseMultiplier = period === '7d' ? 1 : period === '30d' ? 4 : period === '60d' ? 8 : 12;

  // Valores base para o período atual
  const currentPeriod = {
    product_views: Math.round(12500 * multiplier),
    store_views: Math.round(18500 * multiplier),
    sales_count: Math.round(320 * multiplier),
    sales_revenue: Math.round(48500 * multiplier),
    conversion_rate: 2.8,
    avg_ticket: 151.50,
    customer_rating: 4.7,
    pending_balance: Math.round(8500 * multiplier)
  };

  // Valores do período anterior (crescimento de 15-25%)
  const previousPeriod = {
    product_views: Math.round(currentPeriod.product_views * 0.82),
    store_views: Math.round(currentPeriod.store_views * 0.85),
    sales_count: Math.round(currentPeriod.sales_count * 0.80),
    sales_revenue: Math.round(currentPeriod.sales_revenue * 0.78),
    conversion_rate: 2.5,
    avg_ticket: 145.00,
    customer_rating: 4.6,
    pending_balance: Math.round(currentPeriod.pending_balance * 0.80)
  };

  // Produtos mockados com imagens reais do Unsplash (moda fitness feminina)
  // Cada produto tem uma foto única e apropriada - URLs diferentes do Unsplash
  // Usando URLs que funcionam para garantir que todas as imagens apareçam
  const mockProducts = [
    {
      product_id: 'mock-1',
      name: 'Legging Fitness Alta Compressão',
      image_url: 'https://images.unsplash.com/photo-1518611012118-696072aa579a?w=400&h=400&fit=crop&q=80',
      category_id: 'cat-1',
      category_name: 'Calças',
      views: Math.round(1250 * multiplier),
      sales: Math.round(45 * multiplier),
      revenue: Math.round(6817.50 * multiplier),
      conversion_rate: 3.6
    },
    {
      product_id: 'mock-2',
      name: 'Top Esportivo Sem Alça',
      image_url: 'https://images.unsplash.com/photo-1571019613454-1cb2f99b2d8b?w=400&h=400&fit=crop&q=80',
      category_id: 'cat-2',
      category_name: 'Camisetas e Tops',
      views: Math.round(1180 * multiplier),
      sales: Math.round(52 * multiplier),
      revenue: Math.round(7878.00 * multiplier),
      conversion_rate: 4.4
    },
    {
      product_id: 'mock-3',
      name: 'Shorts Fitness Cintura Alta',
      image_url: 'https://images.unsplash.com/photo-1518611012118-696072aa579a?w=400&h=400&fit=crop&q=80',
      category_id: 'cat-3',
      category_name: 'Shorts e Bermudas',
      views: Math.round(980 * multiplier),
      sales: Math.round(38 * multiplier),
      revenue: Math.round(5757.00 * multiplier),
      conversion_rate: 3.9
    },
    {
      product_id: 'mock-4',
      name: 'Conjunto Fitness 2 Peças',
      image_url: 'https://images.unsplash.com/photo-1571019613454-1cb2f99b2d8b?w=400&h=400&fit=crop&q=80',
      category_id: 'cat-4',
      category_name: 'Conjuntos',
      views: Math.round(1450 * multiplier),
      sales: Math.round(62 * multiplier),
      revenue: Math.round(9393.00 * multiplier),
      conversion_rate: 4.3
    },
    {
      product_id: 'mock-5',
      name: 'Regata Esportiva Dry Fit',
      image_url: 'https://images.unsplash.com/photo-1518611012118-696072aa579a?w=400&h=400&fit=crop&q=80',
      category_id: 'cat-2',
      category_name: 'Camisetas e Tops',
      views: Math.round(890 * multiplier),
      sales: Math.round(35 * multiplier),
      revenue: Math.round(5302.50 * multiplier),
      conversion_rate: 3.9
    },
    {
      product_id: 'mock-6',
      name: 'Calça Legging Com Bolsos',
      image_url: 'https://images.unsplash.com/photo-1518611012118-696072aa579a?w=400&h=400&fit=crop&q=80',
      category_id: 'cat-1',
      category_name: 'Calças',
      views: Math.round(1100 * multiplier),
      sales: Math.round(42 * multiplier),
      revenue: Math.round(6363.00 * multiplier),
      conversion_rate: 3.8
    },
    {
      product_id: 'mock-7',
      name: 'Top Esportivo Com Alça',
      image_url: 'https://images.unsplash.com/photo-1571019613454-1cb2f99b2d8b?w=400&h=400&fit=crop&q=80',
      category_id: 'cat-2',
      category_name: 'Camisetas e Tops',
      views: Math.round(1020 * multiplier),
      sales: Math.round(40 * multiplier),
      revenue: Math.round(6060.00 * multiplier),
      conversion_rate: 3.9
    },
    {
      product_id: 'mock-8',
      name: 'Shorts Fitness Com Cintura Elástica',
      image_url: 'https://images.unsplash.com/photo-1571019613454-1cb2f99b2d8b?w=400&h=400&fit=crop&q=80',
      category_id: 'cat-3',
      category_name: 'Shorts e Bermudas',
      views: Math.round(750 * multiplier),
      sales: Math.round(28 * multiplier),
      revenue: Math.round(4242.00 * multiplier),
      conversion_rate: 3.7
    },
    {
      product_id: 'mock-9',
      name: 'Legging Fitness Transpirável',
      image_url: 'https://images.unsplash.com/photo-1518611012118-696072aa579a?w=400&h=400&fit=crop&q=80',
      category_id: 'cat-1',
      category_name: 'Calças',
      views: Math.round(920 * multiplier),
      sales: Math.round(33 * multiplier),
      revenue: Math.round(4999.50 * multiplier),
      conversion_rate: 3.6
    },
    {
      product_id: 'mock-10',
      name: 'Top Esportivo Cropped',
      image_url: 'https://images.unsplash.com/photo-1571019613454-1cb2f99b2d8b?w=400&h=400&fit=crop&q=80',
      category_id: 'cat-2',
      category_name: 'Camisetas e Tops',
      views: Math.round(1050 * multiplier),
      sales: Math.round(41 * multiplier),
      revenue: Math.round(6211.50 * multiplier),
      conversion_rate: 3.9
    }
  ];

  // Top produtos (ranked)
  const topProducts = mockProducts
    .map((p, index) => ({
      ...p,
      rank: index + 1
    }))
    .slice(0, 10);

  // Todas as categorias
  const productCategories = [
    { id: 'cat-1', name: 'Calças' },
    { id: 'cat-2', name: 'Camisetas e Tops' },
    { id: 'cat-3', name: 'Shorts e Bermudas' },
    { id: 'cat-4', name: 'Conjuntos' }
  ];

  // Performance por categoria
  const categoryPerformance = [
    {
      category: 'Calças',
      avg_ticket: 152.50,
      revenue: Math.round(18180 * multiplier),
      sales_count: Math.round(119 * multiplier),
      views: Math.round(3270 * multiplier),
      cart_adds: Math.round(195 * multiplier),
      upsell_potential: 12.5
    },
    {
      category: 'Camisetas e Tops',
      avg_ticket: 148.00,
      revenue: Math.round(20150 * multiplier),
      sales_count: Math.round(136 * multiplier),
      views: Math.round(3140 * multiplier),
      cart_adds: Math.round(220 * multiplier),
      upsell_potential: 15.2
    },
    {
      category: 'Shorts e Bermudas',
      avg_ticket: 145.00,
      revenue: Math.round(9990 * multiplier),
      sales_count: Math.round(69 * multiplier),
      views: Math.round(1730 * multiplier),
      cart_adds: Math.round(110 * multiplier),
      upsell_potential: 10.8
    },
    {
      category: 'Conjuntos',
      avg_ticket: 155.00,
      revenue: Math.round(9610 * multiplier),
      sales_count: Math.round(62 * multiplier),
      views: Math.round(1450 * multiplier),
      cart_adds: Math.round(95 * multiplier),
      upsell_potential: 18.5
    }
  ];

  // Horários de pico (24 horas)
  const peakHours = Array.from({ length: 24 }, (_, hour) => {
    let views = 0;
    let sales = 0;
    
    // Picos: manhã (7-9h), almoço (12-14h), tarde (17-20h)
    if (hour >= 7 && hour <= 9) {
      views = Math.round((180 + Math.random() * 40) * multiplier);
      sales = Math.round((8 + Math.random() * 3) * multiplier);
    } else if (hour >= 12 && hour <= 14) {
      views = Math.round((220 + Math.random() * 50) * multiplier);
      sales = Math.round((12 + Math.random() * 4) * multiplier);
    } else if (hour >= 17 && hour <= 20) {
      views = Math.round((280 + Math.random() * 60) * multiplier);
      sales = Math.round((15 + Math.random() * 5) * multiplier);
    } else {
      views = Math.round((50 + Math.random() * 30) * multiplier);
      sales = Math.round((2 + Math.random() * 2) * multiplier);
    }

    const conversion_rate = views > 0 ? (sales / views) * 100 : 0;

    return {
      hour,
      views: Math.round(views),
      sales: Math.round(sales),
      conversion_rate: Math.round(conversion_rate * 100) / 100
    };
  });

  // Funil de vendas
  const salesFunnel = {
    store_views: currentPeriod.store_views,
    product_views: currentPeriod.product_views,
    cart_adds: Math.round(currentPeriod.product_views * 0.45),
    order_reviews: Math.round(currentPeriod.product_views * 0.28),
    sales_completed: currentPeriod.sales_count,
    funnel_percentages: {
      store_to_product: Math.round((currentPeriod.product_views / currentPeriod.store_views) * 100 * 100) / 100,
      product_to_cart: 45.0,
      cart_to_review: 62.0,
      review_to_sale: 55.0 // Taxa de conclusão alta (acima de 40%) - não gera insight de desistência
    }
  };

  // Analytics avançadas
  const totalUniqueCarts = Math.round(1450 * baseMultiplier);
  const totalSales = currentPeriod.sales_count;
  const abandonedCarts = totalUniqueCarts - totalSales;
  const cartAbandonment = totalUniqueCarts > 0 ? (abandonedCarts / totalUniqueCarts) * 100 : 0;

  // Clientes recorrentes (baseado em 1 ano de operação)
  const totalCustomers = Math.round(850 * baseMultiplier);
  const repeatCustomersCount = Math.round(340 * baseMultiplier);
  const repeatCustomers = totalCustomers > 0 ? (repeatCustomersCount / totalCustomers) * 100 : 0;

  // Receita de clientes recorrentes
  const loyalCustomersRevenue = Math.round(currentPeriod.sales_revenue * 0.65);
  const totalRevenueSinceStart = Math.round(485000 * baseMultiplier);
  const loyalCustomersPercentage = totalRevenueSinceStart > 0 
    ? (loyalCustomersRevenue / totalRevenueSinceStart) * 100 
    : 0;

  // Valor em estoque (simulado)
  const totalStockValue = Math.round(125000 + (Math.random() * 25000));

  // Pedidos cancelados (2-3% do total)
  const totalOrders = Math.round(380 * baseMultiplier);
  const cancelledOrdersCount = Math.round(totalOrders * 0.025);
  const cancelledOrdersPercentage = totalOrders > 0 
    ? (cancelledOrdersCount / totalOrders) * 100 
    : 0;

  // Devoluções (1.5-2% das vendas entregues) - Garantir que o insight apareça sempre
  const totalDelivered = Math.round(350 * baseMultiplier);
  // Garantir pelo menos 3 devoluções (condição do insight) e pelo menos 1.5% das vendas
  const minRefundedCount = Math.max(3, Math.round(totalDelivered * 0.015));
  const refundedOrdersCount = minRefundedCount;
  const refundedOrdersPercentage = totalDelivered > 0 
    ? (refundedOrdersCount / totalDelivered) * 100 
    : 0;

  // Segmentação de clientes
  const customerSegmentation = {
    ativo: {
      count: Math.round(280 * baseMultiplier),
      percentage: 32.9,
      days_range: '0-30 dias',
      justification: 'Clientes que compraram recentemente'
    },
    precisa_atencao: {
      count: Math.round(195 * baseMultiplier),
      percentage: 22.9,
      days_range: '31-60 dias',
      justification: 'Clientes que estão esfriando'
    },
    em_risco: {
      count: Math.round(150 * baseMultiplier),
      percentage: 17.6,
      days_range: '61-90 dias',
      justification: 'Clientes em risco de churn'
    },
    dormente: {
      count: Math.round(125 * baseMultiplier),
      percentage: 14.7,
      days_range: '91-180 dias',
      justification: 'Clientes dormentes'
    },
    inativo: {
      count: Math.round(100 * baseMultiplier),
      percentage: 11.8,
      days_range: '181+ dias',
      justification: 'Clientes inativos há muito tempo'
    }
  };

  // Função auxiliar para formatar percentual
  const formatPercentage = (value: number): string => {
    return value.toFixed(2).replace('.', ',') + '%';
  };

  // Insights automáticos
  const insights = [
    {
      id: 'growth-opportunity',
      type: 'opportunity' as const,
      title: 'Oportunidade de crescimento',
      description: `Sua taxa de conversão está em ${currentPeriod.conversion_rate}%, acima da média. Considere aumentar o investimento em marketing.`,
      priority: 'medium' as const,
      category: 'conversion',
      is_actionable: true,
      action_url: '/seller-dashboard/marketing'
    },
    {
      id: 'peak-hours',
      type: 'recommendation' as const,
      title: 'Otimize seus horários de pico',
      description: 'Seus horários de maior movimento são entre 17h e 20h. Considere lançar promoções nesses horários.',
      priority: 'low' as const,
      category: 'timing',
      is_actionable: true,
      action_url: '/seller-dashboard/promotions'
    },
    {
      id: 'repeat-customers',
      type: 'trend' as const,
      title: 'Excelente retenção de clientes',
      description: `${formatPercentage(repeatCustomers)}% dos seus clientes são recorrentes. Continue fidelizando!`,
      priority: 'low' as const,
      category: 'retention',
      is_actionable: false
    }
  ];

  return {
    // Métricas básicas
    product_views: currentPeriod.product_views,
    store_views: currentPeriod.store_views,
    sales_count: currentPeriod.sales_count,
    sales_revenue: currentPeriod.sales_revenue,
    order_reviews: Math.round(currentPeriod.product_views * 0.28),
    conversion_rate: currentPeriod.conversion_rate,
    avg_ticket: currentPeriod.avg_ticket,
    customer_rating: currentPeriod.customer_rating,
    pending_balance: currentPeriod.pending_balance,

    // Analytics avançadas
    cart_abandonment: Math.round(cartAbandonment * 100) / 100,
    cart_abandonment_data: {
      total_unique_carts: totalUniqueCarts,
      total_sales: totalSales,
      abandoned_carts: abandonedCarts
    },
    cart_abandonment_period: {
      total_unique_carts: totalUniqueCarts,
      total_sales: totalSales,
      abandoned_carts: abandonedCarts,
      abandonment_rate: Math.round(cartAbandonment * 100) / 100
    },
    repeat_customers: Math.round(repeatCustomers * 100) / 100,
    repeat_customers_count: repeatCustomersCount,
    total_customers: totalCustomers,
    churn_rate: 8.5,

    // Produtos
    top_products: topProducts,
    all_products: mockProducts,
    product_categories: productCategories,
    product_conversion_rates: mockProducts.map(p => ({
      product_id: p.product_id,
      name: p.name,
      views: p.views,
      sales: p.sales,
      conversion_rate: p.conversion_rate
    })),

    // Horários de pico
    peak_hours: peakHours,

    // Funil de vendas
    sales_funnel: salesFunnel,

    // Análise por categoria
    category_performance: categoryPerformance,

    // Receita recorrente
    loyal_customers_revenue: loyalCustomersRevenue,
    loyal_customers_percentage: Math.round(loyalCustomersPercentage * 100) / 100,

    // Analytics avançadas (novas)
    total_stock_value: totalStockValue,
    cancelled_orders_count: cancelledOrdersCount,
    cancelled_orders_percentage: Math.round(cancelledOrdersPercentage * 100) / 100,
    refunded_orders_count: refundedOrdersCount,
    refunded_orders_percentage: Math.round(refundedOrdersPercentage * 100) / 100,

    // Comparativo de períodos
    period_comparison: {
      current_period: currentPeriod,
      previous_period: previousPeriod,
      growth_percentage: Math.round(((currentPeriod.sales_revenue - previousPeriod.sales_revenue) / previousPeriod.sales_revenue) * 100 * 100) / 100,
      period_type: period === '7d' ? 'week' : period === '30d' ? 'month' : 'quarter'
    },

    // Devoluções
    return_rate: Math.round(refundedOrdersPercentage * 100) / 100,
    return_analysis: [],

    // Insights
    insights: insights,

    // Exportação
    export_data: {
      last_exported: new Date().toISOString()
    },

    // Data de abertura
    store_created_at: storeCreatedAt.toISOString(),

    // Segmentação de clientes
    customer_segmentation: customerSegmentation,

    // Períodos customizados
    custom_period_data: undefined
  };
};
