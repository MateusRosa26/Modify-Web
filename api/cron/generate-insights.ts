import { createClient, SupabaseClient } from '@supabase/supabase-js';

export const config = { runtime: 'edge' };

// ============================================================
// Types
// ============================================================

interface FunnelRates {
  store_to_product: number;
  product_to_cart: number;
  cart_to_review: number;
  review_to_sale: number;
  total_conversion: number;
}

interface CatalogData {
  totalProducts: number;
  productsWithoutQuality: number;
  hasCustomSizeGuide: boolean;
  hasClothingProducts: boolean;
  lowStockHighViews: Array<{ product_id: string; name: string; views: number; stock: number }>;
  newestProductDate: string | null;
}

interface GeneratedInsight {
  id: string;
  type: 'critical' | 'alert' | 'positive';
  title: string;
  description: string;
  trigger: string;
  category: string;
  action_url?: string;
}

// ============================================================
// Benchmarks (Brazilian fashion e-commerce)
// ============================================================

const BENCHMARKS = {
  store_to_product:  { poor: 25, average: 45, good: 60 },
  product_to_cart:   { poor: 4,  average: 8,  good: 14 },
  cart_to_checkout:  { poor: 25, average: 45, good: 60 },
  checkout_to_sale:  { poor: 35, average: 50, good: 65 },
  total_conversion:  { poor: 0.8, average: 1.5, good: 3.0 },
};

// ============================================================
// Funnel rate calculation from aggregated daily metrics
// ============================================================

function calculateFunnelRates(metrics: {
  store_views: number;
  product_views: number;
  cart_adds: number;
  order_reviews: number;
  sales_count: number;
}): FunnelRates {
  const { store_views, product_views, cart_adds, order_reviews, sales_count } = metrics;

  const safeDiv = (num: number, den: number) =>
    den > 0 ? Math.round((num / den) * 10000) / 100 : 0;

  return {
    store_to_product: safeDiv(product_views, store_views),
    product_to_cart:  safeDiv(cart_adds, product_views),
    cart_to_review:   safeDiv(order_reviews, cart_adds),
    review_to_sale:   safeDiv(sales_count, order_reviews),
    total_conversion: safeDiv(sales_count, store_views),
  };
}

// ============================================================
// 1. Funnel Insights
// ============================================================

function generateFunnelInsights(rates: FunnelRates): GeneratedInsight[] {
  const insights: GeneratedInsight[] = [];

  // Product → Cart < 4%
  if (rates.product_to_cart < BENCHMARKS.product_to_cart.poor) {
    insights.push({
      id: 'low_product_to_cart',
      type: 'alert',
      title: 'Clientes Olham mas Não Adicionam',
      description: 'Seus produtos recebem visitas mas poucos vão para o carrinho. As 3 maiores barreiras em moda são: falta de foto em modelo, sem guia de medidas e descrição incompleta. Resolva uma por vez.',
      trigger: `Taxa de adição ao carrinho: ${rates.product_to_cart.toFixed(2)}%`,
      category: 'funnel',
    });
  }

  // Cart → Review < 25% (critical)
  if (rates.cart_to_review < BENCHMARKS.cart_to_checkout.poor) {
    insights.push({
      id: 'low_cart_to_review',
      type: 'critical',
      title: 'Carrinho Sendo Abandonado',
      description: 'A maioria dos carrinhos são abandonados. Na moda, os principais motivos são frete caro e insegurança com tamanho. Crie um cupom de frete grátis para pedidos acima do seu ticket médio.',
      trigger: `Taxa de revisão de pedidos: ${rates.cart_to_review.toFixed(2)}%`,
      category: 'funnel',
      action_url: '/vendedor/cupons',
    });
  } else if (rates.cart_to_review < BENCHMARKS.cart_to_checkout.average) {
    // Cart → Review >= 25% && < 45% (alert)
    insights.push({
      id: 'medium_cart_to_review',
      type: 'alert',
      title: 'Carrinho Sendo Abandonado',
      description: 'Clientes estão abandonando o carrinho. Na moda, os principais motivos são frete caro e insegurança com tamanho. Ofereça frete grátis ou um cupom de desconto para converter mais vendas.',
      trigger: `Taxa de revisão de pedidos: ${rates.cart_to_review.toFixed(2)}%`,
      category: 'funnel',
      action_url: '/vendedor/cupons',
    });
  }

  // Review → Sale < 35% (critical)
  if (rates.review_to_sale < BENCHMARKS.checkout_to_sale.poor) {
    insights.push({
      id: 'very_low_review_to_sale',
      type: 'critical',
      title: 'Desistência no Checkout',
      description: 'Clientes vão até a finalização mas desistem. Isso geralmente indica que o custo final (produto + frete) surpreendeu. Crie um cupom de desconto para primeira compra.',
      trigger: `Taxa de conclusão: ${rates.review_to_sale.toFixed(2)}%`,
      category: 'funnel',
      action_url: '/vendedor/cupons',
    });
  } else if (rates.review_to_sale < BENCHMARKS.checkout_to_sale.average) {
    // Review → Sale >= 35% && < 50% (alert)
    insights.push({
      id: 'low_review_to_sale',
      type: 'alert',
      title: 'Desistência no Checkout',
      description: 'Clientes chegam até a finalização mas desistem. Isso geralmente indica que o custo final (produto + frete) surpreendeu. Ofereça frete grátis ou crie um cupom de desconto.',
      trigger: `Taxa de conclusão: ${rates.review_to_sale.toFixed(2)}%`,
      category: 'funnel',
      action_url: '/vendedor/cupons',
    });
  }

  // Total conversion > 3% (positive)
  if (rates.total_conversion > BENCHMARKS.total_conversion.good) {
    insights.push({
      id: 'high_total_conversion',
      type: 'positive',
      title: 'Sua Loja Está Convertendo Bem',
      description: 'Sua conversão está acima do mercado de moda! Seu catálogo e preços estão calibrados. Agora invista em divulgar sua loja para atrair mais visitantes.',
      trigger: `Conversão total: ${rates.total_conversion.toFixed(2)}%`,
      category: 'funnel',
    });
  }

  return insights;
}

// ============================================================
// 2. Catalog Insights
// ============================================================

function generateCatalogInsights(catalog: CatalogData): GeneratedInsight[] {
  const insights: GeneratedInsight[] = [];

  // Quality coverage > 50% missing
  if (catalog.totalProducts > 0) {
    const pct = (catalog.productsWithoutQuality / catalog.totalProducts) * 100;
    if (pct > 50) {
      insights.push({
        id: 'low_quality_coverage',
        type: 'alert',
        title: 'Selos de Qualidade Aumentam Vendas',
        description: 'Mais da metade dos seus produtos não têm especificações de qualidade. Produtos com selo vendem mais — o cliente confia quando vê detalhes sobre tecido, acabamento, performance e confecção.',
        trigger: `${pct.toFixed(1)}% dos produtos sem Sistema de Qualidade`,
        category: 'catalog',
      });
    }
  }

  // No custom size guide + has clothing
  if (!catalog.hasCustomSizeGuide && catalog.hasClothingProducts) {
    insights.push({
      id: 'missing_size_guide',
      type: 'alert',
      title: 'Tabela de Medidas Reduz Dúvidas',
      description: 'Sem guia de medidas, o cliente fica inseguro sobre o tamanho e desiste da compra. Marcas com tabela personalizada têm menos abandono de carrinho e menos trocas.',
      trigger: 'Vendedor sem guia de medidas personalizado',
      category: 'catalog',
    });
  }

  // Low stock + high views
  if (catalog.lowStockHighViews.length > 0) {
    const productNames = catalog.lowStockHighViews.slice(0, 3).map(p => p.name).join(', ');
    insights.push({
      id: 'low_stock_high_views',
      type: 'critical',
      title: 'Estoque Crítico em Produtos Populares',
      description: `${productNames} estão com estoque baixo e são dos mais procurados. Cada dia sem estoque é venda perdida — reponha o quanto antes.`,
      trigger: `${catalog.lowStockHighViews.length} produto(s) popular(es) com estoque ≤ 3 unidades`,
      category: 'catalog',
      action_url: '/vendedor/estoque',
    });
  }

  // No new products in 90+ days
  if (catalog.newestProductDate) {
    const daysSince = Math.floor(
      (Date.now() - new Date(catalog.newestProductDate).getTime()) / (1000 * 60 * 60 * 24)
    );
    if (daysSince > 90) {
      insights.push({
        id: 'no_new_products_30d',
        type: 'alert',
        title: 'Seu Catálogo Precisa de Novidades',
        description: `Há ${daysSince} dias sem produtos novos. Clientes de moda buscam novidades constantemente. Adicionar peças novas mantém sua loja relevante e atrai quem já visitou antes.`,
        trigger: `Último produto cadastrado há ${daysSince} dias`,
        category: 'catalog',
        action_url: '/vendedor/produtos/novo',
      });
    }
  }

  return insights;
}

// ============================================================
// 3. Compound Insights
// ============================================================

function generateCompoundInsights(rates: FunnelRates): GeneratedInsight[] {
  const allAbove =
    rates.store_to_product > BENCHMARKS.store_to_product.good &&
    rates.product_to_cart > BENCHMARKS.product_to_cart.good &&
    rates.cart_to_review > BENCHMARKS.cart_to_checkout.good &&
    rates.review_to_sale > BENCHMARKS.checkout_to_sale.good &&
    rates.total_conversion > BENCHMARKS.total_conversion.good;

  if (allAbove) {
    return [{
      id: 'healthy_funnel',
      type: 'positive',
      title: 'Funil de Vendas Saudável',
      description: 'Todas as etapas do seu funil estão acima da média! Seu foco agora deve ser atrair mais visitantes para escalar suas vendas.',
      trigger: 'Todas as taxas acima do benchmark máximo',
      category: 'compound',
    }];
  }
  return [];
}

// ============================================================
// 4. Temporal Insights
// ============================================================

function generateTemporalInsights(
  current: { store_views: number; sales_count: number },
  previous: { store_views: number; sales_count: number },
): GeneratedInsight[] {
  const insights: GeneratedInsight[] = [];

  const visitChange = previous.store_views > 0
    ? ((current.store_views - previous.store_views) / previous.store_views) * 100
    : current.store_views > 0 ? Infinity : 0;

  const salesChange = previous.sales_count > 0
    ? ((current.sales_count - previous.sales_count) / previous.sales_count) * 100
    : current.sales_count > 0 ? Infinity : 0;

  if (visitChange === Infinity || visitChange > 100) {
    insights.push({
      id: 'growth_visits',
      type: 'positive',
      title: visitChange === Infinity ? 'Bem-vinda à Modify!' : 'Visitas Dobraram!',
      description: visitChange === Infinity
        ? 'Suas primeiras visitas chegaram! Garanta uma boa primeira impressão: verifique se as fotos estão em alta qualidade, os preços corretos e o guia de medidas preenchido.'
        : 'Suas visitas dobraram! Aproveite o momento para garantir que seu catálogo está completo, com fotos de qualidade e Sistema de Qualidade preenchido.',
      trigger: visitChange === Infinity
        ? 'Primeiras visitas registradas'
        : `Crescimento de ${visitChange.toFixed(1)}% nas visitas`,
      category: 'temporal',
    });
  }

  if (salesChange === Infinity || salesChange > 50) {
    insights.push({
      id: 'growth_sales',
      type: 'positive',
      title: salesChange === Infinity ? 'Primeira Venda Realizada!' : 'Crescimento Expressivo nas Vendas',
      description: salesChange === Infinity
        ? 'Parabéns pela primeira venda! Envie rápido, embale com carinho e fique atenta aos pedidos. Uma boa experiência faz o cliente voltar e recomendar sua marca.'
        : 'Crescimento expressivo nas vendas. Fique atento ao estoque dos produtos mais vendidos e ao tempo de resposta das mensagens dos clientes.',
      trigger: salesChange === Infinity
        ? 'Primeiras vendas registradas'
        : `Crescimento de ${salesChange.toFixed(1)}% nas vendas`,
      category: 'temporal',
    });
  }

  return insights;
}

// ============================================================
// 5. Product Insights (pick top 1 only)
// ============================================================

interface ProductData {
  product_id: string;
  name: string;
  views: number;
  sales: number;
  favorites: number;
  conversion_rate: number;
  prev_sales: number;
  avg_store_conversion: number;
}

function generateProductInsights(products: ProductData[]): GeneratedInsight[] {
  if (!products.length) return [];

  const avgViews = products.reduce((s, p) => s + p.views, 0) / products.length;

  for (const p of products) {
    // High views + low conversion
    if (p.views > avgViews && p.conversion_rate < p.avg_store_conversion * 0.5 && p.views > 10) {
      return [{
        id: `product_low_conversion_${p.product_id}`,
        type: 'alert',
        title: `${p.name} Atrai Olhares mas Não Converte`,
        description: 'Este produto recebe muitas visitas mas a conversão está abaixo da sua média. Crie um cupom de desconto ou uma promoção para incentivar a compra, e revise a descrição para justificar o valor.',
        trigger: `Views: ${p.views}, Conversão: ${p.conversion_rate.toFixed(1)}% (média loja: ${p.avg_store_conversion.toFixed(1)}%)`,
        category: 'product',
        action_url: '/vendedor/produtos',
      }];
    }

    // High favorites + zero sales
    const avgFavorites = products.reduce((s, pr) => s + pr.favorites, 0) / products.length;
    if (p.favorites > avgFavorites * 2 && p.sales === 0 && p.favorites >= 3) {
      return [{
        id: `product_high_favorites_low_sales_${p.product_id}`,
        type: 'alert',
        title: `${p.name} É Desejado mas Não Vendido`,
        description: 'Muito favoritado mas com poucas vendas — o cliente gosta mas algo o impede. Crie um cupom de desconto para essa peça ou revise o preço.',
        trigger: `Favoritos: ${p.favorites}, Vendas: ${p.sales}`,
        category: 'product',
        action_url: '/vendedor/cupons',
      }];
    }

    // Sales declined > 40%
    if (p.prev_sales >= 3 && p.sales < p.prev_sales * 0.6) {
      const decline = ((p.sales - p.prev_sales) / p.prev_sales) * 100;
      return [{
        id: `product_declining_${p.product_id}`,
        type: 'alert',
        title: `${p.name} Perdendo Força`,
        description: `Vendas deste produto caíram ${Math.abs(decline).toFixed(0)}% no período. Renove as fotos, mude a posição nas seções da loja ou crie uma promoção.`,
        trigger: `Vendas: ${p.sales} (anterior: ${p.prev_sales})`,
        category: 'product',
        action_url: '/vendedor/produtos',
      }];
    }
  }

  return [];
}

// ============================================================
// 6. Segmentation Insights (RFM)
// ============================================================

function generateSegmentationInsights(
  atRiskCount: number,
  loyalCount: number,
  totalCustomers: number,
): GeneratedInsight[] {
  const insights: GeneratedInsight[] = [];

  if (atRiskCount > 0) {
    insights.push({
      id: 'at_risk_growing',
      type: 'critical',
      title: 'Clientes Fiéis Estão Sumindo',
      description: `Você tem ${atRiskCount} cliente${atRiskCount > 1 ? 's' : ''} que compravam frequentemente mas não voltam há mais de 3 meses. Crie um cupom especial de "sentimos sua falta" com 15-20% de desconto para recuperá-los.`,
      trigger: `${atRiskCount} cliente${atRiskCount > 1 ? 's' : ''} em risco de churn`,
      category: 'segmentation',
      action_url: '/vendedor/cupons',
    });
  }

  if (totalCustomers >= 5) {
    const loyalPct = (loyalCount / totalCustomers) * 100;
    if (loyalPct > 30) {
      insights.push({
        id: 'loyal_base_strong',
        type: 'positive',
        title: 'Você Tem uma Base Fiel',
        description: `${loyalPct.toFixed(0)}% dos seus clientes voltam para comprar de novo! Crie campanhas com cupons exclusivos para manter esses clientes engajados.`,
        trigger: `${loyalCount} clientes recorrentes/fiéis de ${totalCustomers} total`,
        category: 'segmentation',
      });
    }
  }

  return insights;
}

// ============================================================
// 7. Rating Insights
// ============================================================

function generateRatingInsights(currentAvg: number, previousAvg: number): GeneratedInsight[] {
  if (previousAvg > 0 && currentAvg > 0) {
    const drop = previousAvg - currentAvg;
    if (drop > 0.5) {
      return [{
        id: 'rating_dropping',
        type: 'alert',
        title: 'Sua Reputação Precisa de Atenção',
        description: `Sua nota caiu de ${previousAvg.toFixed(1)} para ${currentAvg.toFixed(1)}. Leia as avaliações recentes para entender o que os clientes estão apontando. Os motivos mais comuns são: peça diferente da foto, tamanho errado e atraso na entrega.`,
        trigger: `Queda de ${drop.toFixed(1)} pontos na avaliação`,
        category: 'rating',
        action_url: '/vendedor/avaliacoes',
      }];
    }
  }
  return [];
}

// ============================================================
// Prioritization: deduplicate, sort, limit
// ============================================================

function prioritizeInsights(insights: GeneratedInsight[]): GeneratedInsight[] {
  // 1. Remove duplicates by id
  const seen = new Set<string>();
  const unique = insights.filter(i => {
    if (seen.has(i.id)) return false;
    seen.add(i.id);
    return true;
  });

  // 2. Sort by severity, then category priority
  const severityOrder: Record<string, number> = { critical: 0, alert: 1, positive: 2 };
  const categoryPriority: Record<string, number> = {
    compound: 0,
    catalog: 1,
    segmentation: 1,
    temporal: 2,
    product: 2,
    rating: 2,
    funnel: 3,
  };

  unique.sort((a, b) => {
    const sevDiff = (severityOrder[a.type] ?? 9) - (severityOrder[b.type] ?? 9);
    if (sevDiff !== 0) return sevDiff;
    return (categoryPriority[a.category] ?? 9) - (categoryPriority[b.category] ?? 9);
  });

  // 3. Limit to 5, max 2 positives
  const result: GeneratedInsight[] = [];
  let positiveCount = 0;
  for (const insight of unique) {
    if (result.length >= 5) break;
    if (insight.type === 'positive') {
      if (positiveCount >= 2) continue;
      positiveCount++;
    }
    result.push(insight);
  }

  return result;
}

// ============================================================
// Data fetching helpers
// ============================================================

async function fetchDailyMetrics(supabase: SupabaseClient, sellerId: string, days: number) {
  const since = new Date(Date.now() - days * 24 * 60 * 60 * 1000).toISOString().split('T')[0];
  const { data, error } = await supabase
    .from('analytics_daily_metrics')
    .select('store_views, product_views, cart_adds, order_reviews, sales_count, sales_revenue, date')
    .eq('seller_id', sellerId)
    .gte('date', since);
  if (error) throw error;
  return data || [];
}

type MetricsTotals = {
  store_views: number;
  product_views: number;
  cart_adds: number;
  order_reviews: number;
  sales_count: number;
  sales_revenue: number;
};

function aggregateMetrics(rows: Array<Record<string, number>>): MetricsTotals {
  return rows.reduce<MetricsTotals>(
    (acc, r) => ({
      store_views: acc.store_views + (r.store_views || 0),
      product_views: acc.product_views + (r.product_views || 0),
      cart_adds: acc.cart_adds + (r.cart_adds || 0),
      order_reviews: acc.order_reviews + (r.order_reviews || 0),
      sales_count: acc.sales_count + (r.sales_count || 0),
      sales_revenue: acc.sales_revenue + (r.sales_revenue || 0),
    }),
    { store_views: 0, product_views: 0, cart_adds: 0, order_reviews: 0, sales_count: 0, sales_revenue: 0 },
  );
}

async function fetchCatalogData(
  supabase: SupabaseClient,
  sellerId: string,
  productMetrics: Array<{ product_id: string; views: number }>,
): Promise<CatalogData> {
  // Parallel queries for catalog data
  const [productsRes, catSizeRes, subSizeRes, newestRes] = await Promise.all([
    // Products with quality + category info
    supabase
      .from('products')
      .select(`
        id,
        category_id,
        exclusivity_type,
        categories:category_id(id, name),
        quality:product_quality(id, fabric_matrix:fabric_id(id, name))
      `)
      .eq('seller_id', sellerId)
      .eq('status', 'ACTIVE'),
    // Custom size guides (category)
    supabase.from('category_size_tables').select('id').eq('created_by', sellerId).limit(1),
    // Custom size guides (subcategory)
    supabase.from('subcategory_size_tables').select('id').eq('created_by', sellerId).limit(1),
    // Newest product date
    supabase
      .from('products')
      .select('created_at')
      .eq('seller_id', sellerId)
      .eq('status', 'ACTIVE')
      .order('created_at', { ascending: false })
      .limit(1)
      .single(),
  ]);

  const products = productsRes.data || [];
  const totalProducts = products.length;

  // Quality coverage
  const productsWithoutQuality = products.filter(p => {
    if (!p.quality) return true;
    const q = Array.isArray(p.quality) ? p.quality[0] : p.quality;
    return !(q as any)?.fabric_matrix;
  }).length;

  // Custom size guide
  const hasCustomSizeGuide =
    (catSizeRes.data?.length || 0) > 0 || (subSizeRes.data?.length || 0) > 0;

  // Has clothing (exclude bags/accessories/shoes)
  const excludeCategories = ['bolsas e acessórios', 'bolsas e acessorios', 'calçados', 'calcados'];
  const hasClothingProducts = products.some(p => {
    const cat = Array.isArray(p.categories) ? p.categories[0] : p.categories;
    const name = ((cat as any)?.name || '').toLowerCase().trim();
    return !excludeCategories.some(ex => name.includes(ex));
  });

  // Low stock + high views
  let lowStockHighViews: CatalogData['lowStockHighViews'] = [];
  const productsWithMinViews = productMetrics.filter(pm => pm.views >= 5);

  if (productsWithMinViews.length > 0) {
    const sorted = [...productsWithMinViews].sort((a, b) => b.views - a.views);
    const top20Count = Math.max(1, Math.ceil(sorted.length * 0.2));
    const minViews = sorted[top20Count - 1]?.views || 0;
    const topIds = sorted.filter(p => p.views >= minViews).map(p => p.product_id);

    if (topIds.length > 0) {
      const { data: inventoryData } = await supabase
        .from('product_inventory')
        .select('product_id, available_quantity, quantity')
        .in('product_id', topIds)
        .eq('is_active', true)
        .gt('quantity', 0);

      const invMap = new Map(
        (inventoryData || []).map(i => [i.product_id, i.available_quantity || 0])
      );
      const prodMap = new Map(products.map(p => [p.id, p]));

      // Get product names from the products table
      const { data: productNames } = await supabase
        .from('products')
        .select('id, name')
        .in('id', topIds);
      const nameMap = new Map((productNames || []).map(p => [p.id, p.name]));

      lowStockHighViews = sorted
        .filter(pm => {
          const prod = prodMap.get(pm.product_id);
          if (prod?.exclusivity_type === 'unique_piece') return false;
          const stock = invMap.get(pm.product_id);
          return stock !== undefined && stock <= 3 && pm.views >= minViews;
        })
        .slice(0, 5)
        .map(pm => ({
          product_id: pm.product_id,
          name: nameMap.get(pm.product_id) || 'Produto',
          views: pm.views,
          stock: invMap.get(pm.product_id) || 0,
        }));
    }
  }

  return {
    totalProducts,
    productsWithoutQuality,
    hasCustomSizeGuide,
    hasClothingProducts,
    lowStockHighViews,
    newestProductDate: newestRes.data?.created_at || null,
  };
}

async function fetchProductInsightData(
  supabase: SupabaseClient,
  sellerId: string,
): Promise<ProductData[]> {
  const now = Date.now();
  const thirtyDaysAgo = new Date(now - 30 * 24 * 60 * 60 * 1000).toISOString().split('T')[0];
  const sixtyDaysAgo = new Date(now - 60 * 24 * 60 * 60 * 1000).toISOString().split('T')[0];

  // Current 30d product metrics
  const { data: currentMetrics } = await supabase
    .from('analytics_product_metrics')
    .select('product_id, views, sales, conversion_rate')
    .eq('seller_id', sellerId)
    .gte('date', thirtyDaysAgo);

  // Previous 30d product metrics (for decline detection)
  const { data: prevMetrics } = await supabase
    .from('analytics_product_metrics')
    .select('product_id, sales')
    .eq('seller_id', sellerId)
    .gte('date', sixtyDaysAgo)
    .lt('date', thirtyDaysAgo);

  // Wishlist/favorites count per product
  const { data: wishlistData } = await supabase
    .from('wishlists')
    .select('product_id')
    .eq('seller_id', sellerId);

  // Product names
  const productIds = [...new Set((currentMetrics || []).map(m => m.product_id))];
  const { data: productNames } = productIds.length > 0
    ? await supabase.from('products').select('id, name').in('id', productIds)
    : { data: [] };

  // Aggregate current metrics per product
  const currentAgg = new Map<string, { views: number; sales: number }>();
  for (const m of currentMetrics || []) {
    const cur = currentAgg.get(m.product_id) || { views: 0, sales: 0 };
    cur.views += m.views || 0;
    cur.sales += m.sales || 0;
    currentAgg.set(m.product_id, cur);
  }

  // Aggregate previous sales per product
  const prevAgg = new Map<string, number>();
  for (const m of prevMetrics || []) {
    prevAgg.set(m.product_id, (prevAgg.get(m.product_id) || 0) + (m.sales || 0));
  }

  // Wishlist count per product
  const wishlistCounts = new Map<string, number>();
  for (const w of wishlistData || []) {
    wishlistCounts.set(w.product_id, (wishlistCounts.get(w.product_id) || 0) + 1);
  }

  const nameMap = new Map((productNames || []).map(p => [p.id, p.name]));

  // Calculate average store conversion
  let totalViews = 0;
  let totalSales = 0;
  for (const [, v] of currentAgg) {
    totalViews += v.views;
    totalSales += v.sales;
  }
  const avgStoreConversion = totalViews > 0 ? (totalSales / totalViews) * 100 : 0;

  const result: ProductData[] = [];
  for (const [pid, agg] of currentAgg) {
    result.push({
      product_id: pid,
      name: nameMap.get(pid) || 'Produto',
      views: agg.views,
      sales: agg.sales,
      favorites: wishlistCounts.get(pid) || 0,
      conversion_rate: agg.views > 0 ? (agg.sales / agg.views) * 100 : 0,
      prev_sales: prevAgg.get(pid) || 0,
      avg_store_conversion: avgStoreConversion,
    });
  }

  // Sort by views desc for prioritized evaluation
  result.sort((a, b) => b.views - a.views);
  return result;
}

async function fetchSegmentationData(
  supabase: SupabaseClient,
  sellerId: string,
): Promise<{ atRiskCount: number; loyalCount: number; totalCustomers: number }> {
  const threeMonthsAgo = new Date(Date.now() - 90 * 24 * 60 * 60 * 1000).toISOString();

  // Get all completed orders for this seller
  const { data: orders } = await supabase
    .from('orders')
    .select('buyer_id, created_at')
    .eq('seller_id', sellerId)
    .in('status', ['PAYMENT_CONFIRMED', 'IN_PRODUCTION', 'READY_TO_SHIP', 'SHIPPED', 'DELIVERED', 'COMPLETED']);

  if (!orders || orders.length === 0) {
    return { atRiskCount: 0, loyalCount: 0, totalCustomers: 0 };
  }

  // Build customer purchase history
  const customerOrders = new Map<string, { count: number; lastOrder: string }>();
  for (const o of orders) {
    const cur = customerOrders.get(o.buyer_id) || { count: 0, lastOrder: '' };
    cur.count++;
    if (o.created_at > cur.lastOrder) cur.lastOrder = o.created_at;
    customerOrders.set(o.buyer_id, cur);
  }

  const totalCustomers = customerOrders.size;
  let loyalCount = 0;
  let atRiskCount = 0;

  for (const [, data] of customerOrders) {
    const isRecurring = data.count >= 2;
    if (isRecurring) {
      loyalCount++;
      // At-risk: recurring customer who hasn't bought in 3+ months
      if (data.lastOrder < threeMonthsAgo) {
        atRiskCount++;
      }
    }
  }

  return { atRiskCount, loyalCount, totalCustomers };
}

async function fetchRatingData(
  supabase: SupabaseClient,
  sellerId: string,
): Promise<{ currentAvg: number; previousAvg: number }> {
  const thirtyDaysAgo = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString();
  const sixtyDaysAgo = new Date(Date.now() - 60 * 24 * 60 * 60 * 1000).toISOString();

  // Get the seller's user_id to find their products
  const { data: sellerProfile } = await supabase
    .from('seller_profiles')
    .select('id')
    .eq('id', sellerId)
    .single();

  if (!sellerProfile) return { currentAvg: 0, previousAvg: 0 };

  // Get product IDs for this seller
  const { data: products } = await supabase
    .from('products')
    .select('id')
    .eq('seller_id', sellerId)
    .eq('status', 'ACTIVE');

  const productIds = (products || []).map(p => p.id);
  if (productIds.length === 0) return { currentAvg: 0, previousAvg: 0 };

  // Current 30d reviews
  const { data: currentReviews } = await supabase
    .from('product_reviews')
    .select('rating')
    .in('product_id', productIds)
    .gte('created_at', thirtyDaysAgo);

  // Previous 30d reviews
  const { data: prevReviews } = await supabase
    .from('product_reviews')
    .select('rating')
    .in('product_id', productIds)
    .gte('created_at', sixtyDaysAgo)
    .lt('created_at', thirtyDaysAgo);

  const avg = (arr: Array<{ rating: number }>) =>
    arr.length > 0 ? arr.reduce((s, r) => s + r.rating, 0) / arr.length : 0;

  return {
    currentAvg: avg(currentReviews || []),
    previousAvg: avg(prevReviews || []),
  };
}

// ============================================================
// Main handler
// ============================================================

export default async function handler(req: Request) {
  // Verify Vercel Cron secret
  const authHeader = req.headers.get('authorization');
  if (authHeader !== `Bearer ${process.env.CRON_SECRET}`) {
    return new Response('Unauthorized', { status: 401 });
  }

  const supabase = createClient(
    (process.env.NEXT_PUBLIC_SUPABASE_URL || process.env.SUPABASE_URL)!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!
  );

  const startTime = Date.now();
  let sellersProcessed = 0;
  let totalInsightsGenerated = 0;
  const errors: string[] = [];

  try {
    // Get all sellers with recent metrics data (last 90 days)
    const { data: sellers, error: sellersError } = await supabase
      .from('analytics_daily_metrics')
      .select('seller_id')
      .gte('date', new Date(Date.now() - 90 * 24 * 60 * 60 * 1000).toISOString().split('T')[0]);

    if (sellersError) throw sellersError;

    const uniqueSellers = [...new Set(sellers.map(s => s.seller_id))];

    for (const sellerId of uniqueSellers) {
      try {
        // ---- Fetch all data for this seller ----

        // 1. Daily metrics for last 90 days (for funnel)
        const allMetrics = await fetchDailyMetrics(supabase, sellerId, 90);

        // Minimum data check: need at least 50 store views
        const totals = aggregateMetrics(allMetrics as any[]);
        if (totals.store_views < 50) {
          sellersProcessed++;
          continue;
        }

        // 2. Split into current 30d vs previous 30d for temporal
        const thirtyDaysAgo = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString().split('T')[0];
        const sixtyDaysAgo = new Date(Date.now() - 60 * 24 * 60 * 60 * 1000).toISOString().split('T')[0];

        const currentRows = allMetrics.filter((r: any) => r.date >= thirtyDaysAgo);
        const previousRows = allMetrics.filter((r: any) => r.date >= sixtyDaysAgo && r.date < thirtyDaysAgo);

        const currentAgg = aggregateMetrics(currentRows as any[]);
        const previousAgg = aggregateMetrics(previousRows as any[]);

        // 3. Funnel rates from full 90d data
        const rates = calculateFunnelRates(totals);

        // 4. Product metrics for last 30d (for catalog low-stock detection)
        const { data: productMetricsRaw } = await supabase
          .from('analytics_product_metrics')
          .select('product_id, views')
          .eq('seller_id', sellerId)
          .gte('date', thirtyDaysAgo);

        // Aggregate product views
        const prodViewsMap = new Map<string, number>();
        for (const pm of productMetricsRaw || []) {
          prodViewsMap.set(pm.product_id, (prodViewsMap.get(pm.product_id) || 0) + (pm.views || 0));
        }
        const productMetricsAgg = Array.from(prodViewsMap.entries()).map(([product_id, views]) => ({
          product_id,
          views,
        }));

        // ---- Run all generators ----
        // Parallel data fetches
        const [catalogData, productData, segData, ratingData] = await Promise.all([
          fetchCatalogData(supabase, sellerId, productMetricsAgg),
          fetchProductInsightData(supabase, sellerId),
          fetchSegmentationData(supabase, sellerId),
          fetchRatingData(supabase, sellerId),
        ]);

        const allInsights: GeneratedInsight[] = [
          ...generateFunnelInsights(rates),
          ...generateCatalogInsights(catalogData),
          ...generateCompoundInsights(rates),
          ...generateTemporalInsights(currentAgg, previousAgg),
          ...generateProductInsights(productData),
          ...generateSegmentationInsights(segData.atRiskCount, segData.loyalCount, segData.totalCustomers),
          ...generateRatingInsights(ratingData.currentAvg, ratingData.previousAvg),
        ];

        // Prioritize
        const finalInsights = prioritizeInsights(allInsights);

        // ---- UPSERT into analytics_insights ----
        if (finalInsights.length > 0) {
          const now = new Date().toISOString();
          const expiresAt = new Date(Date.now() + 14 * 24 * 60 * 60 * 1000).toISOString();

          // Delete existing insights for this seller, then insert fresh
          // (safer than relying on unique constraint that may not exist)
          await supabase
            .from('analytics_insights')
            .delete()
            .eq('seller_id', sellerId)
            .eq('is_read', false);

          const rows = finalInsights.map(insight => ({
            seller_id: sellerId,
            insight_type: insight.id,
            title: insight.title,
            description: insight.description,
            priority: insight.type,
            category: insight.category,
            action_url: insight.action_url || null,
            trigger_text: insight.trigger,
            is_read: false,
            expires_at: expiresAt,
            created_at: now,
          }));

          const { error: insertError } = await supabase
            .from('analytics_insights')
            .insert(rows);

          if (insertError) {
            errors.push(`Seller ${sellerId}: insert failed - ${insertError.message}`);
          } else {
            totalInsightsGenerated += finalInsights.length;
          }
        }

        sellersProcessed++;
      } catch (sellerError: any) {
        errors.push(`Seller ${sellerId}: ${sellerError.message}`);
        sellersProcessed++;
      }
    }

    // Clean expired insights
    await supabase
      .from('analytics_insights')
      .delete()
      .lt('expires_at', new Date().toISOString());

    // Log success
    await supabase.from('analytics_job_log').insert({
      job_name: 'generate_weekly_insights',
      rows_processed: sellersProcessed,
      status: 'success',
      duration_ms: Date.now() - startTime,
      metadata: {
        total_insights: totalInsightsGenerated,
        errors: errors.length > 0 ? errors : undefined,
      },
    });

    return new Response(
      JSON.stringify({
        success: true,
        sellersProcessed,
        totalInsightsGenerated,
        errors: errors.length > 0 ? errors : undefined,
      }),
      { status: 200, headers: { 'Content-Type': 'application/json' } }
    );
  } catch (error: any) {
    // Log error
    await supabase.from('analytics_job_log').insert({
      job_name: 'generate_weekly_insights',
      status: 'error',
      error_msg: error.message,
      duration_ms: Date.now() - startTime,
    });

    return new Response(
      JSON.stringify({ error: error.message }),
      { status: 500, headers: { 'Content-Type': 'application/json' } }
    );
  }
}
