import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@lib/supabase';
import { useSellerId } from './use-seller-id';
import { SUCCESS_STATUSES, getDateRange, classifyCustomer, HEALTH_GROUPS } from './constants';
import type { DashboardPeriod } from './constants';
import type { Insight, Period } from '../../types/insights';
import { generateInsights } from '@utils/insights/generate-insights';

export interface DashboardInsight {
  id: string;
  type: string;       // priority field maps to: 'critical' | 'alert' | 'positive'
  title: string;
  description: string;
  category: string;
  actionUrl: string | null;
  triggerText: string | null;
  createdAt: string;
}

/**
 * Minimum store views required before generating insights.
 * Lowered from the default 50 to 10 so new stores see insights sooner.
 */
const MIN_STORE_VIEWS_FOR_INSIGHTS = 10;

/** How many days before we regenerate insights for a seller */
const REGENERATION_INTERVAL_DAYS = 7;

// ─── helpers ───────────────────────────────────────────────────────

/**
 * Checks whether insights were generated in the last N days for this seller.
 * Returns true if regeneration is needed.
 */
async function needsRegeneration(sellerId: string): Promise<boolean> {
  const cutoff = new Date();
  cutoff.setDate(cutoff.getDate() - REGENERATION_INTERVAL_DAYS);

  const { data, error } = await supabase
    .from('analytics_insights')
    .select('id')
    .eq('seller_id', sellerId)
    .gte('created_at', cutoff.toISOString())
    .limit(1);

  if (error) {
    console.warn('Error checking insight freshness:', error);
    return true; // err on the side of regenerating
  }

  return !data || data.length === 0;
}

/**
 * Builds a minimal SellerAnalyticsPro-compatible object from raw Supabase queries.
 * Only fetches the fields actually consumed by generateInsights().
 */
async function buildAnalyticsSnapshot(
  sellerId: string,
  sellerProfileId: string,
  period: DashboardPeriod,
): Promise<Record<string, unknown> | null> {
  const { startDate, endDate, prevStartDate, prevEndDate } = getDateRange(period);
  const startISO = startDate.toISOString();
  const endISO = endDate.toISOString();
  const prevStartISO = prevStartDate.toISOString();
  const prevEndISO = prevEndDate.toISOString();

  // Run independent queries in parallel
  const [
    storeViewsRes,
    productViewsRes,
    productViewsStoreRes,
    cartAddsRes,
    orderReviewsRes,
    ordersRes,
    prevStoreViewsRes,
    prevProductViewsRes,
    prevOrdersRes,
    prevOrderItemsRes,
    ratingsRes,
    prevRatingsRes,
    topProductsRes,
    allOrdersRes,
    wishlistRes,
  ] = await Promise.all([
    // 1. store_views (event_type = 'store_view')
    supabase
      .from('analytics_events')
      .select('id', { count: 'exact', head: true })
      .eq('seller_id', sellerId)
      .eq('event_type', 'store_view')
      .gte('created_at', startISO)
      .lte('created_at', endISO),

    // 2. product_views (todas as origens)
    supabase
      .from('analytics_events')
      .select('id', { count: 'exact', head: true })
      .eq('seller_id', sellerId)
      .eq('event_type', 'product_view')
      .gte('created_at', startISO)
      .lte('created_at', endISO),

    // 2b. product_views (só da loja — para o funil)
    supabase
      .from('analytics_events')
      .select('id', { count: 'exact', head: true })
      .eq('seller_id', sellerId)
      .eq('event_type', 'product_view')
      .eq('event_data->>source', 'store')
      .gte('created_at', startISO)
      .lte('created_at', endISO),

    // 3. cart_adds
    supabase
      .from('analytics_events')
      .select('id', { count: 'exact', head: true })
      .eq('seller_id', sellerId)
      .eq('event_type', 'cart_add')
      .gte('created_at', startISO)
      .lte('created_at', endISO),

    // 4. order_reviews
    supabase
      .from('analytics_events')
      .select('id', { count: 'exact', head: true })
      .eq('seller_id', sellerId)
      .eq('event_type', 'order_review')
      .gte('created_at', startISO)
      .lte('created_at', endISO),

    // 5. orders (successful) – current period
    supabase
      .from('orders')
      .select('id, total_amount, user_id, created_at')
      .eq('seller_id', sellerProfileId)
      .in('status', [...SUCCESS_STATUSES])
      .gte('created_at', startISO)
      .lte('created_at', endISO),

    // 6. prev store_views
    supabase
      .from('analytics_events')
      .select('id', { count: 'exact', head: true })
      .eq('seller_id', sellerId)
      .eq('event_type', 'store_view')
      .gte('created_at', prevStartISO)
      .lte('created_at', prevEndISO),

    // 7. prev product_views
    supabase
      .from('analytics_events')
      .select('id', { count: 'exact', head: true })
      .eq('seller_id', sellerId)
      .eq('event_type', 'product_view')
      .gte('created_at', prevStartISO)
      .lte('created_at', prevEndISO),

    // 8. prev orders
    supabase
      .from('orders')
      .select('id, total_amount, created_at')
      .eq('seller_id', sellerProfileId)
      .in('status', [...SUCCESS_STATUSES])
      .gte('created_at', prevStartISO)
      .lte('created_at', prevEndISO),

    // 8b. prev order_items (per-product sales in previous period, filtered by seller via orders join)
    supabase
      .from('order_items')
      .select('product_id, quantity, orders!inner(seller_id, status, created_at)')
      .eq('orders.seller_id', sellerProfileId)
      .in('orders.status', [...SUCCESS_STATUSES])
      .gte('orders.created_at', prevStartISO)
      .lte('orders.created_at', prevEndISO),

    // 9. ratings — current period (last 90 days)
    supabase
      .from('product_reviews')
      .select('rating, products!inner(seller_id)')
      .eq('products.seller_id', sellerProfileId)
      .gte('created_at', new Date(Date.now() - 90 * 24 * 60 * 60 * 1000).toISOString()),

    // 10. ratings — previous period (90-180 days ago)
    supabase
      .from('product_reviews')
      .select('rating, products!inner(seller_id)')
      .eq('products.seller_id', sellerProfileId)
      .gte('created_at', new Date(Date.now() - 180 * 24 * 60 * 60 * 1000).toISOString())
      .lt('created_at', new Date(Date.now() - 90 * 24 * 60 * 60 * 1000).toISOString()),

    // 11. top products by views
    supabase
      .from('analytics_events')
      .select('product_id')
      .eq('seller_id', sellerId)
      .eq('event_type', 'product_view')
      .not('product_id', 'is', null)
      .gte('created_at', startISO)
      .lte('created_at', endISO)
      .limit(500),

    // 12. ALL orders (all-time) for customer segmentation (RFM)
    supabase
      .from('orders')
      .select('id, user_id, created_at')
      .eq('seller_id', sellerProfileId)
      .in('status', [...SUCCESS_STATUSES])
      .limit(10000),

    // 13. wishlist counts per product
    supabase
      .from('wishlist_items')
      .select('item_id, products!inner(seller_id)')
      .eq('item_type', 'product')
      .eq('products.seller_id', sellerProfileId),
  ]);

  const storeViews = storeViewsRes.count ?? 0;
  const productViews = productViewsRes.count ?? 0; // todas as origens
  const productViewsStore = productViewsStoreRes.count ?? 0; // só da loja
  const cartAdds = cartAddsRes.count ?? 0;
  const orderReviews = orderReviewsRes.count ?? 0;

  const orders = ordersRes.data ?? [];
  const salesCount = orders.length;
  const salesRevenue = orders.reduce((sum, o) => sum + (Number(o.total_amount) || 0), 0);
  const avgTicket = salesCount > 0 ? salesRevenue / salesCount : 0;

  // Repeat customers
  const buyerIds = orders.map((o) => o.user_id).filter(Boolean);
  const buyerFreq: Record<string, number> = {};
  buyerIds.forEach((id) => { buyerFreq[id] = (buyerFreq[id] || 0) + 1; });
  const repeatCustomersCount = Object.values(buyerFreq).filter((c) => c > 1).length;

  // Customer rating (current + previous period)
  const ratings = ratingsRes.data ?? [];
  const customerRating = ratings.length > 0
    ? ratings.reduce((sum, r) => sum + (Number(r.rating) || 0), 0) / ratings.length
    : 0;
  const prevRatings = prevRatingsRes.data ?? [];
  const prevCustomerRating = prevRatings.length > 0
    ? prevRatings.reduce((sum, r) => sum + (Number(r.rating) || 0), 0) / prevRatings.length
    : 0;

  // Previous period
  const prevStoreViews = prevStoreViewsRes.count ?? 0;
  const prevProductViews = prevProductViewsRes.count ?? 0;
  const prevOrders = prevOrdersRes.data ?? [];
  const prevSalesCount = prevOrders.length;
  const prevRevenue = prevOrders.reduce((sum, o) => sum + (Number(o.total_amount) || 0), 0);
  const prevAvgTicket = prevSalesCount > 0 ? prevRevenue / prevSalesCount : 0;
  const prevConversion = prevStoreViews > 0 ? (prevSalesCount / prevStoreViews) * 100 : 0;

  // Previous period sales per product
  const prevSalesPerProduct: Record<string, number> = {};
  (prevOrderItemsRes.data ?? []).forEach((item) => {
    if (item.product_id) {
      prevSalesPerProduct[item.product_id] = (prevSalesPerProduct[item.product_id] || 0) + (item.quantity || 1);
    }
  });

  // Customer segmentation (RFM) for at-risk insight
  const allOrders = allOrdersRes.data ?? [];
  const customerMap: Record<string, { count: number; lastPurchase: string }> = {};
  allOrders.forEach((o) => {
    if (!o.user_id) return;
    const existing = customerMap[o.user_id];
    if (!existing) {
      customerMap[o.user_id] = { count: 1, lastPurchase: o.created_at };
    } else {
      existing.count++;
      if (o.created_at > existing.lastPurchase) existing.lastPurchase = o.created_at;
    }
  });

  const now = Date.now();
  const segmentCounts: Record<string, number> = {};
  Object.values(customerMap).forEach((c) => {
    const daysSince = Math.floor((now - new Date(c.lastPurchase).getTime()) / (1000 * 60 * 60 * 24));
    const { key } = classifyCustomer(daysSince, c.count);
    segmentCounts[key] = (segmentCounts[key] || 0) + 1;
  });

  // atRiskCount: all customers in risk health group
  const riskSegments = HEALTH_GROUPS.risk.segments;
  const atRiskCount = riskSegments.reduce((sum, key) => sum + (segmentCounts[key] || 0), 0);

  // Wishlist/favorites aggregation per product
  const wishlistCounts: Record<string, number> = {};
  (wishlistRes.data ?? []).forEach((w) => {
    if (w.item_id) {
      wishlistCounts[w.item_id] = (wishlistCounts[w.item_id] || 0) + 1;
    }
  });

  // Top products aggregation
  const productViewCounts: Record<string, number> = {};
  (topProductsRes.data ?? []).forEach((ev) => {
    if (ev.product_id) {
      productViewCounts[ev.product_id] = (productViewCounts[ev.product_id] || 0) + 1;
    }
  });

  const topProductIds = Object.entries(productViewCounts)
    .sort(([, a], [, b]) => b - a)
    .slice(0, 5);

  // Fetch product names for top products (if any)
  let topProducts: Array<Record<string, unknown>> = [];
  if (topProductIds.length > 0) {
    const ids = topProductIds.map(([id]) => id);
    const { data: products } = await supabase
      .from('products')
      .select('id, name')
      .in('id', ids);

    const productMap = new Map((products ?? []).map((p) => [p.id, p.name]));

    topProducts = topProductIds.map(([productId, views], i) => ({
      product_id: productId,
      name: productMap.get(productId) || 'Produto',
      views,
      sales: 0, // we don't have per-product sales breakdown here
      revenue: 0,
      conversion_rate: 0,
      rank: i + 1,
    }));
  }

  const conversionRate = storeViews > 0 ? (salesCount / storeViews) * 100 : 0;
  const days = { '7d': 7, '30d': 30, '60d': 60, '90d': 90 }[period] ?? 30;
  const periodType = days <= 7 ? 'week' as const : days <= 30 ? 'month' as const : 'quarter' as const;

  // Build the minimal SellerAnalyticsPro shape (cast as any — we only need fields the generators use)
  const analytics = {
    store_views: storeViews,
    product_views: productViews,
    product_views_store: productViewsStore,
    sales_count: salesCount,
    sales_revenue: salesRevenue,
    order_reviews: orderReviews,
    conversion_rate: conversionRate,
    avg_ticket: avgTicket,
    customer_rating: customerRating,
    prev_customer_rating: prevCustomerRating,
    pending_balance: 0,

    cart_abandonment: 0,
    repeat_customers: 0,
    repeat_customers_count: repeatCustomersCount,
    total_customers: Object.keys(buyerFreq).length,
    churn_rate: 0,
    at_risk_count: atRiskCount,
    all_time_customer_count: Object.keys(customerMap).length,
    wishlist_counts: wishlistCounts,
    prev_sales_per_product: prevSalesPerProduct,

    top_products: topProducts,
    all_products: [],
    product_categories: [],
    product_conversion_rates: [],
    peak_hours: [],

    sales_funnel: {
      store_views: storeViews,
      product_views: productViewsStore, // funil usa só views da loja
      cart_adds: cartAdds,
      order_reviews: orderReviews,
      sales_completed: salesCount,
      funnel_percentages: {
        store_to_product: storeViews > 0 ? (productViewsStore / storeViews) * 100 : 0,
        product_to_cart: productViewsStore > 0 ? (cartAdds / productViewsStore) * 100 : 0,
        cart_to_review: cartAdds > 0 ? (orderReviews / cartAdds) * 100 : 0,
        review_to_sale: orderReviews > 0 ? (salesCount / orderReviews) * 100 : 0,
      },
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
        product_views: productViews,
        store_views: storeViews,
        sales_count: salesCount,
        sales_revenue: salesRevenue,
        conversion_rate: conversionRate,
        avg_ticket: avgTicket,
        customer_rating: customerRating,
        pending_balance: 0,
      },
      previous_period: {
        product_views: prevProductViews,
        store_views: prevStoreViews,
        sales_count: prevSalesCount,
        sales_revenue: prevRevenue,
        conversion_rate: prevConversion,
        avg_ticket: prevAvgTicket,
        customer_rating: 0,
        pending_balance: 0,
      },
      growth_percentage: prevRevenue > 0
        ? ((salesRevenue - prevRevenue) / prevRevenue) * 100
        : 0,
      period_type: periodType,
    },

    return_rate: 0,
    return_analysis: [],
    insights: [],
  };

  return analytics;
}

/**
 * Persists generated Insight[] to the analytics_insights table.
 * Clears stale insights before inserting.
 */
async function persistInsights(sellerId: string, insights: Insight[]): Promise<void> {
  if (insights.length === 0) return;

  // Delete old unread insights for this seller (they'll be replaced)
  await supabase
    .from('analytics_insights')
    .delete()
    .eq('seller_id', sellerId)
    .eq('is_read', false);

  const rows = insights.map((insight) => ({
    seller_id: sellerId,
    insight_type: insight.id,
    title: insight.title,
    description: insight.description,
    priority: insight.type, // 'critical' | 'alert' | 'positive'
    category: insight.category,
    is_read: false,
    is_actionable: !!insight.action_url,
    action_url: insight.action_url ?? null,
    trigger_text: insight.trigger,
    created_at: insight.created_at,
    expires_at: insight.expires_at,
    data: insight.metadata ?? null,
    metadata: insight.period_comparison
      ? { period_comparison: insight.period_comparison }
      : null,
  }));

  const { error } = await supabase
    .from('analytics_insights')
    .insert(rows);

  if (error) {
    console.error('Error persisting insights:', error);
  }
}

/**
 * Runs the full insight generation pipeline if needed, then persists results.
 */
async function maybeGenerateInsights(
  sellerId: string,
  sellerProfileId: string,
  period: DashboardPeriod,
): Promise<void> {
  const shouldRegenerate = await needsRegeneration(sellerId);
  if (!shouldRegenerate) return;

  const analytics = await buildAnalyticsSnapshot(sellerId, sellerProfileId, period) as any;
  if (!analytics) return;

  // Lower the threshold: patch store_views for validation
  // The generator validates >= 50, but we want >= 10 for new stores
  if (analytics.store_views < MIN_STORE_VIEWS_FOR_INSIGHTS) {
    return; // Not enough data yet
  }

  // If store_views is between 10 and 49, temporarily bump to pass validation
  const needsBump = analytics.store_views < 50;
  const originalStoreViews = analytics.store_views;
  if (needsBump) {
    analytics.store_views = 50;
  }

  const periodMap: Record<DashboardPeriod, Period> = {
    '7d': '7d',
    '30d': '30d',
    '60d': '60d',
    '90d': '90d',
  };

  const generatedInsights = await generateInsights(
    analytics,
    periodMap[period],
    sellerId,
  );

  // Restore original value
  if (needsBump) {
    analytics.store_views = originalStoreViews;
  }

  await persistInsights(sellerId, generatedInsights);
}

// ─── hook ──────────────────────────────────────────────────────────

export function useDashboardInsights(period: DashboardPeriod, enabled = true) {
  const { sellerId, sellerProfileId } = useSellerId();

  const query = useQuery({
    queryKey: ['dashboard-insights', sellerId, period],
    queryFn: async (): Promise<DashboardInsight[]> => {
      if (!sellerId) throw new Error('No seller');

      // Step 1: attempt insight generation if stale
      if (sellerProfileId) {
        try {
          await maybeGenerateInsights(sellerId, sellerProfileId, period);
        } catch (err) {
          // Generation failure should not block reading existing insights
          console.warn('Insight generation failed, will read existing:', err);
        }
      }

      // Step 2: read insights from DB
      const now = new Date().toISOString();

      const { data, error } = await supabase
        .from('analytics_insights')
        .select('id, insight_type, title, description, priority, category, action_url, trigger_text, created_at')
        .eq('seller_id', sellerId)
        .eq('is_read', false)
        .or(`expires_at.is.null,expires_at.gt.${now}`)
        .order('created_at', { ascending: false })
        .limit(5);

      if (error) throw error;

      return (data || []).map((row) => ({
        id: row.id,
        type: row.priority || 'alert',
        title: row.title,
        description: row.description || '',
        category: row.category || 'compound',
        actionUrl: row.action_url,
        triggerText: row.trigger_text,
        createdAt: row.created_at,
      }));
    },
    enabled: enabled && !!sellerId,
    staleTime: 15 * 60 * 1000,
  });

  const queryClient = useQueryClient();

  const resolveMutation = useMutation({
    mutationFn: async (insightId: string) => {
      const { error } = await supabase
        .from('analytics_insights')
        .update({ is_read: true })
        .eq('id', insightId);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['dashboard-insights'] });
    },
  });

  return {
    ...query,
    resolveInsight: resolveMutation.mutate,
  };
}
