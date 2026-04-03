import { useMemo } from 'react';
import type { DashboardPeriod, TimeSeriesPoint } from './constants';
import type { DashboardKpis } from './use-dashboard-kpis';
import type { ChartData } from './use-dashboard-chart';
import type { DashboardFunnel, FunnelStage, FunnelRate } from './use-dashboard-funnel';
import type { DashboardInsight } from './use-dashboard-insights';
import type { DashboardProducts, ProductRow } from './use-dashboard-products';
import type { DashboardCustomers, CustomerSegment, HealthGroupData } from './use-dashboard-customers';
import type { DashboardBehavior, PeakDay } from './use-dashboard-behavior';
import type { DashboardOperations, StockAlert } from './use-dashboard-operations';
import type { DashboardCoupons, CouponData, CampaignData } from './use-dashboard-coupons';
import { FUNNEL_COLORS, getBenchmarkLevel } from './constants';

const PERIOD_DAYS: Record<DashboardPeriod, number> = { '7d': 7, '30d': 30, '60d': 60, '90d': 90 };

// ─── helpers ────────────────────────────────────────────────────────

/** Generate 30 daily dates ending today */
function generateDates(count: number): string[] {
  const dates: string[] = [];
  const today = new Date();
  for (let i = count - 1; i >= 0; i--) {
    const d = new Date(today);
    d.setDate(d.getDate() - i);
    dates.push(d.toISOString().split('T')[0]);
  }
  return dates;
}

/** Build a sparkline series with organic growth noise */
function buildSparkline(dates: string[], base: number, variance: number, trend = 0.02): TimeSeriesPoint[] {
  return dates.map((date, i) => {
    const trendFactor = 1 + trend * (i / dates.length);
    const noise = 1 + (Math.sin(i * 1.7) * 0.3 + Math.cos(i * 0.9) * 0.2) * variance;
    return { date, value: Math.round(base * trendFactor * noise * 100) / 100 };
  });
}

/** Build revenue chart with daily variation */
function buildRevenueChart(dates: string[]): TimeSeriesPoint[] {
  const dailyAvg = 24850 / 30;
  return dates.map((date, i) => {
    // Weekday pattern: higher mid-week, lower on weekends
    const dayOfWeek = new Date(date).getDay();
    const weekdayFactor = [0.6, 0.85, 1.1, 1.0, 1.15, 1.2, 0.7][dayOfWeek];
    const noise = 0.7 + Math.sin(i * 2.1) * 0.25 + Math.random() * 0.1;
    return { date, value: Math.round(dailyAvg * weekdayFactor * noise * 100) / 100 };
  });
}

// ─── mock data ──────────────────────────────────────────────────────

const DATES_30 = generateDates(30);

// ── KPIs ────────────────────────────────────────────────────────────

const demoKpis: DashboardKpis = {
  revenue: 24850,
  revenueChange: 12.4,
  revenueSeries: buildSparkline(DATES_30, 828, 0.4),
  sales: 47,
  salesChange: 8.7,
  salesSeries: buildSparkline(DATES_30, 1.6, 0.6),
  conversionRate: 2.8,
  conversionChange: 5.2,
  conversionSeries: buildSparkline(DATES_30, 2.8, 0.3, 0.01),
  avgTicket: 528,
  avgTicketChange: 3.4,
  avgTicketSeries: buildSparkline(DATES_30, 528, 0.2, 0.005),
  impressions: 11900,
  impressionsChange: 22.5,
  storeViews: 1842,
  storeViewsChange: 15.3,
  productViews: 3210,
  productViewsChange: 18.1,
  cartAdds: 284,
  cartAddsChange: -2.1,
  favorites: 892,
  favoritesChange: 0,
};

// ── Chart ───────────────────────────────────────────────────────────

const demoChartByTab: Record<string, ChartData> = {
  revenue: { currentSeries: buildRevenueChart(DATES_30), previousSeries: [] },
  sales: { currentSeries: buildSparkline(DATES_30, 1.6, 0.6), previousSeries: [] },
  visits: { currentSeries: buildSparkline(DATES_30, 61, 0.4), previousSeries: [] },
  product_views: { currentSeries: buildSparkline(DATES_30, 107, 0.5), previousSeries: [] },
  cart_adds: { currentSeries: buildSparkline(DATES_30, 9.5, 0.5), previousSeries: [] },
  conversion: { currentSeries: buildSparkline(DATES_30, 2.8, 0.3, 0.01), previousSeries: [] },
};

// ── Funnel (6 etapas) ──────────────────────────────────────────────

const funnelValues = [3210, 1842, 1058, 284, 176, 47];
const funnelLabels = ['Viram Produtos', 'Visitaram a Loja', 'Viram Produtos da Loja', 'Add ao Carrinho', 'Revisaram Pedido', 'Compraram'];
const funnelMax = Math.max(...funnelValues, 1);

// Rates between stages
const allToStore = (funnelValues[1] / funnelValues[0]) * 100;        // ~57.3%
const storeToProduct = (funnelValues[2] / funnelValues[1]) * 100;    // ~57.4%
const productToCart = (funnelValues[3] / funnelValues[2]) * 100;      // ~26.8%
const cartToCheckout = (funnelValues[4] / funnelValues[3]) * 100;     // ~62.0%
const checkoutToSale = (funnelValues[5] / funnelValues[4]) * 100;     // ~26.7%

const demoFunnelStages: FunnelStage[] = funnelValues.map((value, i) => ({
  label: funnelLabels[i],
  value,
  percentage: (value / funnelMax) * 100,
  color: FUNNEL_COLORS[i],
  benchmarkLevel: i <= 1
    ? 'average' as const
    : getBenchmarkLevel(
        [0, 0, storeToProduct, productToCart, cartToCheckout, checkoutToSale][i],
        ['', '', 'store_to_product', 'product_to_cart', 'cart_to_checkout', 'checkout_to_sale'][i],
      ),
}));

const demoFunnelRates: FunnelRate[] = [
  {
    label: `${allToStore.toFixed(1).replace('.', ',')}% visitaram a loja`,
    value: allToStore,
    benchmarkKey: 'product_view_to_store',
    benchmarkLevel: 'average' as const,
  },
  {
    label: `${storeToProduct.toFixed(1).replace('.', ',')}% viram produtos da loja`,
    value: storeToProduct,
    benchmarkKey: 'store_to_product',
    benchmarkLevel: getBenchmarkLevel(storeToProduct, 'store_to_product'),
  },
  {
    label: `${productToCart.toFixed(1).replace('.', ',')}% adicionaram ao carrinho`,
    value: productToCart,
    benchmarkKey: 'product_to_cart',
    benchmarkLevel: getBenchmarkLevel(productToCart, 'product_to_cart'),
  },
  {
    label: `${cartToCheckout.toFixed(1).replace('.', ',')}% revisaram o pedido`,
    value: cartToCheckout,
    benchmarkKey: 'cart_to_checkout',
    benchmarkLevel: getBenchmarkLevel(cartToCheckout, 'cart_to_checkout'),
  },
  {
    label: `${checkoutToSale.toFixed(1).replace('.', ',')}% compraram`,
    value: checkoutToSale,
    benchmarkKey: 'checkout_to_sale',
    benchmarkLevel: getBenchmarkLevel(checkoutToSale, 'checkout_to_sale'),
  },
];

const demoFunnel: DashboardFunnel = {
  stages: demoFunnelStages,
  rates: demoFunnelRates,
  productViewsAll: 3210,
};

// ── Insights ────────────────────────────────────────────────────────

const demoInsights: DashboardInsight[] = [
  {
    id: 'demo-insight-1',
    type: 'critical',
    title: 'Carrinho Sendo Abandonado',
    description: '87% dos carrinhos são abandonados. Na moda, os principais motivos são frete caro e insegurança com tamanho. Crie um cupom de frete grátis para pedidos acima do seu ticket médio.',
    category: 'funnel',
    actionUrl: '/vendedor/cupons',
    triggerText: 'Taxa de abandono: 87%',
    createdAt: new Date().toISOString(),
  },
  {
    id: 'demo-insight-2',
    type: 'alert',
    title: 'Seu Catálogo Precisa de Novidades',
    description: 'Há 14 dias sem produtos novos. Clientes de moda buscam novidades constantemente. Adicionar peças novas mantém sua loja relevante e atrai quem já visitou antes.',
    category: 'catalog',
    actionUrl: '/vendedor/produtos/novo',
    triggerText: 'Último produto cadastrado há 14 dias',
    createdAt: new Date(Date.now() - 2 * 24 * 60 * 60 * 1000).toISOString(),
  },
  {
    id: 'demo-insight-3',
    type: 'positive',
    title: 'Sua Loja Está Convertendo Bem',
    description: 'Sua conversão está acima do mercado de moda! Seu catálogo e preços estão calibrados. Agora invista em divulgar sua loja para atrair mais visitantes.',
    category: 'compound',
    actionUrl: null,
    triggerText: 'Conversão total: 3,2% (benchmark: 3,0%)',
    createdAt: new Date(Date.now() - 1 * 24 * 60 * 60 * 1000).toISOString(),
  },
];

// All 18 insight types for preview mode (?demo&insights=all)
const allInsights: DashboardInsight[] = [
  // ── FUNIL (4) ──
  { id: 'i-01', type: 'alert', title: 'Clientes Olham mas Não Adicionam', description: 'Seus produtos recebem visitas mas poucos vão para o carrinho. As 3 maiores barreiras em moda são: falta de foto em modelo, sem guia de medidas e descrição incompleta. Resolva uma por vez.', category: 'funnel', actionUrl: '/vendedor/produtos', triggerText: 'Taxa product→cart: 2,8% (benchmark: 4%)', createdAt: new Date().toISOString() },
  { id: 'i-02', type: 'critical', title: 'Carrinho Sendo Abandonado', description: '87% dos carrinhos são abandonados. Na moda, os principais motivos são frete caro e insegurança com tamanho. Crie um cupom de frete grátis para pedidos acima do seu ticket médio.', category: 'funnel', actionUrl: '/vendedor/cupons', triggerText: 'Taxa de abandono: 87% (benchmark: 85%)', createdAt: new Date().toISOString() },
  { id: 'i-03', type: 'critical', title: 'Desistência no Checkout', description: 'Clientes vão até a finalização mas desistem. Isso geralmente indica que o custo final (produto + frete) surpreendeu. Crie um cupom de desconto para primeira compra.', category: 'funnel', actionUrl: '/vendedor/cupons', triggerText: 'Taxa checkout→sale: 28% (benchmark: 35%)', createdAt: new Date().toISOString() },
  { id: 'i-04', type: 'positive', title: 'Sua Loja Está Convertendo Bem', description: 'Sua conversão está acima do mercado de moda! Seu catálogo e preços estão calibrados. Agora invista em divulgar sua loja para atrair mais visitantes.', category: 'funnel', actionUrl: null, triggerText: 'Conversão total: 3,2% (benchmark: 3,0%)', createdAt: new Date().toISOString() },

  // ── CATÁLOGO (4) ──
  { id: 'i-05', type: 'alert', title: 'Selos de Qualidade Aumentam Vendas', description: '62% dos seus produtos não têm especificações de qualidade. Produtos com selo vendem mais — o cliente confia quando vê detalhes sobre tecido, acabamento, performance e confecção.', category: 'catalog', actionUrl: '/vendedor/produtos', triggerText: '62% sem Sistema de Qualidade', createdAt: new Date().toISOString() },
  { id: 'i-06', type: 'alert', title: 'Tabela de Medidas Reduz Dúvidas', description: 'Sem guia de medidas, o cliente fica inseguro sobre o tamanho e desiste da compra. Marcas com tabela personalizada têm menos abandono de carrinho e menos trocas.', category: 'catalog', actionUrl: '/vendedor/tabelas-de-tamanho', triggerText: 'Sem guia de medidas personalizado', createdAt: new Date().toISOString() },
  { id: 'i-07', type: 'critical', title: 'Estoque Crítico em Produtos Populares', description: 'Vestido Midi Floral e Blusa Cropped Tricot estão com estoque baixo e são dos mais procurados. Cada dia sem estoque é venda perdida — reponha o quanto antes.', category: 'catalog', actionUrl: '/vendedor/estoque', triggerText: '2 produtos populares com estoque crítico', createdAt: new Date().toISOString() },
  { id: 'i-08', type: 'alert', title: 'Seu Catálogo Precisa de Novidades', description: 'Há 90 dias sem produtos novos. Clientes de moda buscam novidades constantemente. Adicionar peças novas mantém sua loja relevante e atrai quem já visitou antes.', category: 'catalog', actionUrl: '/vendedor/produtos/novo', triggerText: 'Último produto cadastrado há 90 dias', createdAt: new Date().toISOString() },

  // ── PRODUTO ESPECÍFICO (3) ──
  { id: 'i-09', type: 'alert', title: 'Calça Wide Leg Linho Atrai Olhares mas Não Converte', description: 'Este produto recebe muitas visitas mas a conversão está abaixo da sua média. Crie um cupom de desconto ou uma promoção para incentivar a compra, e revise a descrição para justificar o valor.', category: 'product', actionUrl: '/vendedor/cupons', triggerText: 'Views: 518, Conversão: 1,5% (média loja: 2,8%)', createdAt: new Date().toISOString() },
  { id: 'i-10', type: 'alert', title: 'Saia Midi Plissada É Desejada mas Não Vendida', description: 'Muito favoritada mas com poucas vendas — o cliente gosta mas algo o impede. Crie um cupom de desconto para essa peça ou revise o preço.', category: 'product', actionUrl: '/vendedor/cupons', triggerText: 'Favoritos: 47, Vendas: 5', createdAt: new Date().toISOString() },
  { id: 'i-11', type: 'alert', title: 'Conjunto Alfaiataria Perdendo Força', description: 'Vendas deste produto caíram 42% no período. Renove as fotos, mude a posição nas seções da loja ou crie uma promoção.', category: 'product', actionUrl: '/vendedor/produtos', triggerText: 'Vendas: 4 (anterior: 7)', createdAt: new Date().toISOString() },

  // ── SEGMENTAÇÃO (2) ──
  { id: 'i-12', type: 'critical', title: 'Clientes Fiéis Estão Sumindo', description: 'Clientes que compravam frequentemente não voltam há mais de 3 meses. Crie um cupom especial de "sentimos sua falta" com 15-20% de desconto para recuperá-los.', category: 'segmentation', actionUrl: '/vendedor/cupons', triggerText: 'Clientes em risco: 8 (+35%)', createdAt: new Date().toISOString() },
  { id: 'i-13', type: 'positive', title: 'Você Tem uma Base Fiel', description: '42% dos seus clientes voltam para comprar de novo! Crie campanhas com cupons exclusivos para manter esses clientes engajados.', category: 'segmentation', actionUrl: '/vendedor/cupons', triggerText: '13 clientes recorrentes/fiéis de 31 total', createdAt: new Date().toISOString() },

  // ── TEMPORAL (2) ──
  { id: 'i-14', type: 'positive', title: 'Bem-vinda à Modify!', description: 'Suas primeiras visitas chegaram! Garanta uma boa primeira impressão: verifique se as fotos estão em alta qualidade, os preços corretos e o guia de medidas preenchido.', category: 'temporal', actionUrl: '/vendedor/produtos', triggerText: 'Primeiras visitas registradas', createdAt: new Date().toISOString() },
  { id: 'i-15', type: 'positive', title: 'Primeira Venda Realizada!', description: 'Parabéns pela primeira venda! Envie rápido, embale com carinho e fique atenta aos pedidos. Uma boa experiência faz o cliente voltar e recomendar sua marca.', category: 'temporal', actionUrl: '/vendedor/pedidos', triggerText: 'Primeiras vendas registradas', createdAt: new Date().toISOString() },

  // ── CUPOM (1) ──
  { id: 'i-16', type: 'alert', title: 'Cupom DESCONTO20 Não Está Compensando', description: 'Este cupom tem ROI de 0,7x — o desconto está custando mais do que gera em receita. Reduza o percentual, aumente o valor mínimo de compra ou desative.', category: 'coupon', actionUrl: '/vendedor/cupons', triggerText: 'ROI: 0,7x', createdAt: new Date().toISOString() },

  // ── AVALIAÇÃO (1) ──
  { id: 'i-17', type: 'alert', title: 'Sua Reputação Precisa de Atenção', description: 'Sua nota caiu de 4,8 para 4,2. Leia as avaliações recentes para entender o que os clientes estão apontando. Os motivos mais comuns são: peça diferente da foto, tamanho errado e atraso na entrega.', category: 'rating', actionUrl: '/vendedor/avaliacoes', triggerText: 'Queda de 0,6 pontos na avaliação', createdAt: new Date().toISOString() },

  // ── COMPOUND (1) ──
  { id: 'i-18', type: 'positive', title: 'Funil de Vendas Saudável', description: 'Todas as etapas do seu funil estão acima da média! Seu foco agora deve ser atrair mais visitantes para escalar suas vendas.', category: 'compound', actionUrl: null, triggerText: 'Todas as taxas acima do benchmark', createdAt: new Date().toISOString() },
];

// ── Products ────────────────────────────────────────────────────────

const CATEGORY_COLORS = ['#e6a57e', '#c28358', '#a67245', '#8a6132', '#d4b59e', '#b8927a', '#967256'];

const demoProductRows: ProductRow[] = [
  {
    id: 'demo-prod-1',
    name: 'Vestido Midi Floral',
    imageUrl: null,
    impressions: 3120,
    views: 842,
    cartAdds: 68,
    sales: 14,
    revenue: 4186,
    conversionRate: 1.66,
    trend: 'up',
    categoryName: 'Vestidos',
  },
  {
    id: 'demo-prod-2',
    name: 'Blusa Cropped Tricot',
    imageUrl: null,
    impressions: 2340,
    views: 623,
    cartAdds: 52,
    sales: 11,
    revenue: 1649,
    conversionRate: 1.77,
    trend: 'up',
    categoryName: 'Blusas',
  },
  {
    id: 'demo-prod-3',
    name: 'Calça Wide Leg Linho',
    imageUrl: null,
    impressions: 1890,
    views: 518,
    cartAdds: 41,
    sales: 8,
    revenue: 2392,
    conversionRate: 1.54,
    trend: 'stable',
    categoryName: 'Calças',
  },
  {
    id: 'demo-prod-4',
    name: 'Saia Midi Plissada',
    imageUrl: null,
    impressions: 1520,
    views: 412,
    cartAdds: 35,
    sales: 5,
    revenue: 1245,
    conversionRate: 1.21,
    trend: 'stable',
    categoryName: 'Saias',
  },
  {
    id: 'demo-prod-5',
    name: 'Conjunto Alfaiataria',
    imageUrl: null,
    impressions: 1410,
    views: 387,
    cartAdds: 28,
    sales: 4,
    revenue: 3196,
    conversionRate: 1.03,
    trend: 'up',
    categoryName: 'Conjuntos',
  },
  {
    id: 'demo-prod-6',
    name: 'Blazer Oversized',
    imageUrl: null,
    impressions: 1080,
    views: 298,
    cartAdds: 22,
    sales: 3,
    revenue: 1047,
    conversionRate: 1.01,
    trend: 'down',
    categoryName: 'Blazers',
  },
  {
    id: 'demo-prod-7',
    name: 'Cardigan Alongado',
    imageUrl: null,
    impressions: 890,
    views: 245,
    cartAdds: 18,
    sales: 1,
    revenue: 289,
    conversionRate: 0.41,
    trend: 'down',
    categoryName: 'Blusas',
  },
  {
    id: 'demo-prod-8',
    name: 'Macacão Utilitário',
    imageUrl: null,
    impressions: 650,
    views: 178,
    cartAdds: 12,
    sales: 1,
    revenue: 459,
    conversionRate: 0.56,
    trend: 'stable',
    categoryName: 'Macacões',
  },
];

const demoProducts: DashboardProducts = {
  products: demoProductRows,
  categoryData: [
    { name: 'Vestidos', value: 4186, color: CATEGORY_COLORS[0] },
    { name: 'Conjuntos', value: 3196, color: CATEGORY_COLORS[1] },
    { name: 'Calças', value: 2392, color: CATEGORY_COLORS[2] },
    { name: 'Blusas', value: 1938, color: CATEGORY_COLORS[3] },
    { name: 'Saias', value: 1245, color: CATEGORY_COLORS[4] },
    { name: 'Blazers', value: 1047, color: CATEGORY_COLORS[5] },
    { name: 'Macacões', value: 459, color: CATEGORY_COLORS[6] },
  ],
  categorySalesData: [
    { name: 'Vestidos', value: 14, color: CATEGORY_COLORS[0] },
    { name: 'Blusas', value: 12, color: CATEGORY_COLORS[1] },
    { name: 'Calças', value: 8, color: CATEGORY_COLORS[2] },
    { name: 'Saias', value: 5, color: CATEGORY_COLORS[3] },
    { name: 'Conjuntos', value: 4, color: CATEGORY_COLORS[4] },
    { name: 'Blazers', value: 3, color: CATEGORY_COLORS[5] },
    { name: 'Macacões', value: 1, color: CATEGORY_COLORS[6] },
  ],
  categoryViewsData: [
    { name: 'Vestidos', value: 842, color: CATEGORY_COLORS[0] },
    { name: 'Blusas', value: 868, color: CATEGORY_COLORS[1] },
    { name: 'Calças', value: 518, color: CATEGORY_COLORS[2] },
    { name: 'Saias', value: 412, color: CATEGORY_COLORS[3] },
    { name: 'Conjuntos', value: 387, color: CATEGORY_COLORS[4] },
    { name: 'Blazers', value: 298, color: CATEGORY_COLORS[5] },
    { name: 'Macacões', value: 178, color: CATEGORY_COLORS[6] },
  ],
  colorData: [
    { name: 'Preto', value: 18, hex: '#171717' },
    { name: 'Branco', value: 12, hex: '#fafafa' },
    { name: 'Bege', value: 8, hex: '#d4b59e' },
    { name: 'Terracota', value: 5, hex: '#c2410c' },
    { name: 'Azul Marinho', value: 4, hex: '#1e3a5f' },
  ],
  sizeData: [
    { size: 'PP', count: 3 },
    { size: 'P', count: 12 },
    { size: 'M', count: 18 },
    { size: 'G', count: 10 },
    { size: 'GG', count: 4 },
  ],
};

// ── Customers ───────────────────────────────────────────────────────

const totalCustomers = 35;

const demoCustomerSegments: CustomerSegment[] = [
  {
    key: 'recent_new',
    name: 'Novo Ativo',
    count: 12,
    percentage: (12 / totalCustomers) * 100,
    color: '#86c7a0',
    justification: 'Comprou pela 1a vez recentemente',
    suggestedAction: 'Enviar cupom de boas-vindas (10%)',
  },
  {
    key: 'recent_recurring',
    name: 'Recorrente',
    count: 8,
    percentage: (8 / totalCustomers) * 100,
    color: '#86c7a0',
    justification: 'Comprou 2-3 vezes e continua ativo',
    suggestedAction: 'Enviar cupom de frete grátis',
  },
  {
    key: 'recent_loyal',
    name: 'Fiel',
    count: 5,
    percentage: (5 / totalCustomers) * 100,
    color: '#86c7a0',
    justification: 'Compra frequentemente, seus melhores clientes',
    suggestedAction: 'Enviar cupom exclusivo (10%)',
  },
  {
    key: 'distant_new',
    name: 'Sumiu',
    count: 2,
    percentage: (2 / totalCustomers) * 100,
    color: '#e2b97e',
    justification: 'Comprou 1 vez há 4-9 meses e não voltou',
    suggestedAction: 'Enviar cupom saudade (10%)',
  },
  {
    key: 'distant_recurring',
    name: 'Esfriando',
    count: 2,
    percentage: (2 / totalCustomers) * 100,
    color: '#e2b97e',
    justification: 'Era recorrente, não compra há 4-9 meses',
    suggestedAction: 'Enviar campanha de 15% off',
  },
  {
    key: 'distant_loyal',
    name: 'Em Risco',
    count: 1,
    percentage: (1 / totalCustomers) * 100,
    color: '#d4897a',
    justification: 'Era fiel, não compra há 4-9 meses',
    suggestedAction: 'Resgatar com 20% off',
  },
  {
    key: 'very_distant_new',
    name: 'Perdido',
    count: 1,
    percentage: (1 / totalCustomers) * 100,
    color: '#e2b97e',
    justification: 'Comprou 1 vez há 9+ meses, difícil reativar',
    suggestedAction: 'Enviar campanha de reencontro (15%)',
  },
  {
    key: 'very_distant_recurring',
    name: 'Dormente',
    count: 2,
    percentage: (2 / totalCustomers) * 100,
    color: '#d4897a',
    justification: 'Era recorrente, sumiu há 9+ meses',
    suggestedAction: 'Enviar surpresa de 20% off',
  },
  {
    key: 'very_distant_loyal',
    name: 'Precisa Resgatar',
    count: 2,
    percentage: (2 / totalCustomers) * 100,
    color: '#d4897a',
    justification: 'Era fiel, sumiu há 9+ meses. Ação urgente.',
    suggestedAction: 'Enviar cupom exclusivo (25%)',
  },
];

const demoHealthGroups: HealthGroupData[] = [
  {
    key: 'active',
    label: 'Ativos',
    color: '#86c7a0',
    segments: demoCustomerSegments.filter((s) =>
      ['recent_new', 'recent_recurring', 'recent_loyal'].includes(s.key)
    ),
    customerCount: 25,
    revenue: 18200,
  },
  {
    key: 'attention',
    label: 'Precisam de Atenção',
    color: '#e2b97e',
    segments: demoCustomerSegments.filter((s) =>
      ['distant_new', 'distant_recurring', 'very_distant_new'].includes(s.key)
    ),
    customerCount: 5,
    revenue: 3680,
  },
  {
    key: 'risk',
    label: 'Em Risco',
    color: '#d4897a',
    segments: demoCustomerSegments.filter((s) =>
      ['distant_loyal', 'very_distant_recurring', 'very_distant_loyal'].includes(s.key)
    ),
    customerCount: 5,
    revenue: 6920,
  },
];

const demoCustomers: DashboardCustomers = {
  healthGroups: demoHealthGroups,
  segments: demoCustomerSegments,
  totalCustomers,
  uniqueCustomersPeriod: 22,
  repeatRate: 41.9,
  churnRate: 28.6,
  loyalRevenue: 8450,
  loyalRevenuePercentage: 34.0,
  cartAbandonment: 38.0,
};

// ── Behavior ────────────────────────────────────────────────────────

// Mon–Sun order (reordered like the hook does)
const demoPeakDays: PeakDay[] = [
  { day: 'Seg', dayIndex: 0, count: 210 },
  { day: 'Ter', dayIndex: 1, count: 312 },
  { day: 'Qua', dayIndex: 2, count: 268 },
  { day: 'Qui', dayIndex: 3, count: 298 },
  { day: 'Sex', dayIndex: 4, count: 325 },
  { day: 'Sáb', dayIndex: 5, count: 245 },
  { day: 'Dom', dayIndex: 6, count: 184 },
];

const demoBehavior: DashboardBehavior = {
  peakDays: demoPeakDays,
  hasDeviceData: true,
  deviceData: { mobile: 68, desktop: 28, tablet: 4 },
  hasTrafficData: true,
  trafficData: [
    { source: 'Instagram', percentage: 45 },
    { source: 'Busca Modify', percentage: 25 },
    { source: 'Direto', percentage: 18 },
    { source: 'Google', percentage: 12 },
  ],
  hasVisitorData: true,
  visitorData: { newVisitors: 847, returning: 475, newPct: 64, returningPct: 36 },
};

// ── Operations ──────────────────────────────────────────────────────

const demoStockAlerts: StockAlert[] = [
  {
    productId: 'demo-prod-1',
    productName: 'Vestido Midi Floral',
    quantity: 1,
    sales: 14,
    severity: 'critical',
  },
  {
    productId: 'demo-prod-2',
    productName: 'Blusa Cropped Tricot',
    quantity: 3,
    sales: 11,
    severity: 'warning',
  },
];

const demoOperations: DashboardOperations = {
  avgRating: 4.7,
  cancelCount: 2,
  cancelRate: 4.1,
  refundCount: 0,
  refundRate: 0,
  activeProducts: 23,
  totalStock: 342,
  stockValue: 45800,
  awaitingShipment: 3,
  stockAlerts: demoStockAlerts,
};

// ── Coupons ─────────────────────────────────────────────────────────

const demoCouponData: CouponData[] = [
  {
    id: 'demo-coupon-1',
    code: 'VERAO10',
    discountType: 'percentage',
    discountValue: 10,
    currentUses: 23,
    usageLimit: 50,
    validUntil: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString(),
    revenue: 2890,
    totalDiscount: 322,
    roi: 8.0,
    avgTicket: 125.65,
  },
  {
    id: 'demo-coupon-2',
    code: 'FRETEGRATIS',
    discountType: 'free_shipping',
    discountValue: 0,
    currentUses: 8,
    usageLimit: null,
    validUntil: null,
    revenue: 1420,
    totalDiscount: 312,
    roi: 3.2,
    avgTicket: 177.50,
  },
];

const demoCampaignData: CampaignData[] = [
  {
    id: 'demo-campaign-1',
    codePrefix: 'SAUDADE10',
    discountType: 'percentage',
    discountValue: 10,
    dispatchStatus: 'completed',
    totalCodes: 12,
    usedCodes: 4,
    validUntil: new Date(Date.now() + 15 * 24 * 60 * 60 * 1000).toISOString(),
    sourceType: 'segment',
    revenue: 1840,
    totalDiscount: 184,
    roi: 9.0,
    createdAt: new Date(Date.now() - 10 * 24 * 60 * 60 * 1000).toISOString(),
  },
  {
    id: 'demo-campaign-2',
    codePrefix: 'VOLTE15',
    discountType: 'percentage',
    discountValue: 15,
    dispatchStatus: 'completed',
    totalCodes: 5,
    usedCodes: 1,
    validUntil: new Date(Date.now() + 20 * 24 * 60 * 60 * 1000).toISOString(),
    sourceType: 'segment',
    revenue: 520,
    totalDiscount: 78,
    roi: 5.7,
    createdAt: new Date(Date.now() - 5 * 24 * 60 * 60 * 1000).toISOString(),
  },
];

const demoCoupons: DashboardCoupons = {
  coupons: demoCouponData,
  campaigns: demoCampaignData,
};

// ─── main export ────────────────────────────────────────────────────

export interface DemoData {
  kpis: { data: DashboardKpis; isLoading: false; isError: false };
  chart: { data: ChartData; isLoading: false; isError: false };
  funnel: { data: DashboardFunnel; isLoading: false; isError: false };
  insights: { data: DashboardInsight[]; isLoading: false; isError: false; resolveInsight: () => void };
  products: { data: DashboardProducts; isLoading: false; isError: false };
  customers: { data: DashboardCustomers; isLoading: false; isError: false };
  behavior: { data: DashboardBehavior; isLoading: false; isError: false };
  operations: { data: DashboardOperations; isLoading: false; isError: false };
  coupons: { data: DashboardCoupons; isLoading: false; isError: false };
}

export function useDemoData(chartTab: string = 'revenue', period: DashboardPeriod = '30d'): DemoData {
  const showAllInsights = new URLSearchParams(window.location.search).get('insights') === 'all';

  const chartData = useMemo(() => {
    const days = PERIOD_DAYS[period];
    const dates = generateDates(days);
    const builders: Record<string, () => ChartData> = {
      revenue: () => ({ currentSeries: buildRevenueChart(dates), previousSeries: [] }),
      sales: () => ({ currentSeries: buildSparkline(dates, 1.6, 0.6), previousSeries: [] }),
      visits: () => ({ currentSeries: buildSparkline(dates, 61, 0.4), previousSeries: [] }),
      product_views: () => ({ currentSeries: buildSparkline(dates, 107, 0.5), previousSeries: [] }),
      cart_adds: () => ({ currentSeries: buildSparkline(dates, 9.5, 0.5), previousSeries: [] }),
      conversion: () => ({ currentSeries: buildSparkline(dates, 2.8, 0.3, 0.01), previousSeries: [] }),
    };
    return (builders[chartTab] || builders.revenue)();
  }, [chartTab, period]);

  return {
    kpis: { data: demoKpis, isLoading: false as const, isError: false as const },
    chart: { data: chartData, isLoading: false as const, isError: false as const },
    funnel: { data: demoFunnel, isLoading: false as const, isError: false as const },
    insights: {
      data: showAllInsights ? allInsights : demoInsights,
      isLoading: false as const,
      isError: false as const,
      resolveInsight: () => { /* no-op in demo mode */ },
    },
    products: { data: demoProducts, isLoading: false as const, isError: false as const },
    customers: { data: demoCustomers, isLoading: false as const, isError: false as const },
    behavior: { data: demoBehavior, isLoading: false as const, isError: false as const },
    operations: { data: demoOperations, isLoading: false as const, isError: false as const },
    coupons: { data: demoCoupons, isLoading: false as const, isError: false as const },
  };
}
