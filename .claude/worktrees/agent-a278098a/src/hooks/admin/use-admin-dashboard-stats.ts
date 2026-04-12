import { useQuery } from '@tanstack/react-query';
import { supabase } from '@lib/supabase';

/* ── Types ── */
export interface SummaryCards {
  totalOrders: number;
  totalRevenue: number;
  averageTicket: number;
  newUsers: number;
}

export interface DailySalesEntry {
  date: string;
  orders: number;
  revenue: number;
}

export interface MonthlyRevenueEntry {
  month: string;
  revenue: number;
}

export interface FunnelEntry {
  step: string;
  count: number;
}

export interface TopProductEntry {
  name: string;
  quantity: number;
}

export interface TopSellerEntry {
  name: string;
  revenue: number;
}

/* ── Helpers ── */
function startOfMonth(): string {
  const d = new Date();
  return new Date(d.getFullYear(), d.getMonth(), 1).toISOString();
}

function daysAgo(n: number): string {
  const d = new Date();
  d.setDate(d.getDate() - n);
  d.setHours(0, 0, 0, 0);
  return d.toISOString();
}

function monthsAgo(n: number): string {
  const d = new Date();
  d.setMonth(d.getMonth() - n);
  d.setDate(1);
  d.setHours(0, 0, 0, 0);
  return d.toISOString();
}

const MONTH_NAMES = ['Jan', 'Fev', 'Mar', 'Abr', 'Mai', 'Jun', 'Jul', 'Ago', 'Set', 'Out', 'Nov', 'Dez'];

function formatMonthLabel(dateStr: string): string {
  const d = new Date(dateStr);
  const mm = MONTH_NAMES[d.getMonth()];
  const yy = String(d.getFullYear()).slice(-2);
  return `${mm}/${yy}`;
}

const FUNNEL_EVENTS = ['product_view', 'cart_add', 'checkout_start', 'sale'] as const;
const FUNNEL_LABELS: Record<string, string> = {
  product_view: 'Visualizações',
  cart_add: 'Carrinho',
  checkout_start: 'Checkout',
  sale: 'Vendas',
};

/* ── Hook ── */
export function useAdminDashboardStats() {
  // Query 1: Monthly summary cards
  const summaryQuery = useQuery({
    queryKey: ['admin', 'dashboard', 'summary'],
    queryFn: async (): Promise<SummaryCards> => {
      const monthStart = startOfMonth();

      // Orders count + revenue
      const { data: ordersData } = await supabase
        .from('orders')
        .select('total_amount')
        .gte('created_at', monthStart);

      const rows = ordersData ?? [];
      const totalOrders = rows.length;
      const totalRevenue = rows.reduce((sum, r) => sum + (Number(r.total_amount) || 0), 0);
      const averageTicket = totalOrders > 0 ? totalRevenue / totalOrders : 0;

      // New users
      const { count } = await supabase
        .from('users')
        .select('id', { count: 'exact', head: true })
        .gte('created_at', monthStart);

      return {
        totalOrders,
        totalRevenue,
        averageTicket,
        newUsers: count ?? 0,
      };
    },
    staleTime: 60 * 1000,
  });

  // Query 2: Daily sales last 30 days
  const dailySalesQuery = useQuery({
    queryKey: ['admin', 'dashboard', 'daily-sales'],
    queryFn: async (): Promise<DailySalesEntry[]> => {
      const since = daysAgo(30);
      const { data } = await supabase
        .from('orders')
        .select('created_at, total_amount')
        .gte('created_at', since)
        .order('created_at', { ascending: true });

      const map = new Map<string, { orders: number; revenue: number }>();
      (data ?? []).forEach((r) => {
        const dateKey = r.created_at.slice(0, 10); // YYYY-MM-DD
        const prev = map.get(dateKey) ?? { orders: 0, revenue: 0 };
        prev.orders += 1;
        prev.revenue += Number(r.total_amount) || 0;
        map.set(dateKey, prev);
      });

      return Array.from(map.entries())
        .sort(([a], [b]) => a.localeCompare(b))
        .map(([date, v]) => ({ date, ...v }));
    },
    staleTime: 5 * 60 * 1000,
  });

  // Query 3: Monthly revenue last 6 months
  const monthlyRevenueQuery = useQuery({
    queryKey: ['admin', 'dashboard', 'monthly-revenue'],
    queryFn: async (): Promise<MonthlyRevenueEntry[]> => {
      const since = monthsAgo(6);
      const { data } = await supabase
        .from('orders')
        .select('created_at, total_amount')
        .gte('created_at', since)
        .order('created_at', { ascending: true });

      const map = new Map<string, number>();
      (data ?? []).forEach((r) => {
        const label = formatMonthLabel(r.created_at);
        map.set(label, (map.get(label) ?? 0) + (Number(r.total_amount) || 0));
      });

      return Array.from(map.entries()).map(([month, revenue]) => ({ month, revenue }));
    },
    staleTime: 5 * 60 * 1000,
  });

  // Query 4: Conversion funnel
  const funnelQuery = useQuery({
    queryKey: ['admin', 'dashboard', 'funnel'],
    queryFn: async (): Promise<FunnelEntry[]> => {
      const since = daysAgo(30);
      const { data } = await supabase
        .from('analytics_events')
        .select('event_type')
        .in('event_type', [...FUNNEL_EVENTS])
        .gte('created_at', since);

      const counts = new Map<string, number>();
      (data ?? []).forEach((r) => {
        counts.set(r.event_type, (counts.get(r.event_type) ?? 0) + 1);
      });

      return FUNNEL_EVENTS.map((ev) => ({
        step: FUNNEL_LABELS[ev],
        count: counts.get(ev) ?? 0,
      }));
    },
    staleTime: 5 * 60 * 1000,
  });

  // Query 5: Top 5 products
  const topProductsQuery = useQuery({
    queryKey: ['admin', 'dashboard', 'top-products'],
    queryFn: async (): Promise<TopProductEntry[]> => {
      const since = daysAgo(30);
      const { data } = await supabase
        .from('order_items')
        .select('product_id, quantity, products(name)')
        .gte('created_at', since);

      const map = new Map<string, { name: string; quantity: number }>();
      (data ?? []).forEach((r: Record<string, unknown>) => {
        const pid = String(r.product_id);
        const productData = r.products as { name: string } | null;
        const name = productData?.name ?? pid;
        const qty = Number(r.quantity) || 1;
        const prev = map.get(pid);
        if (prev) {
          prev.quantity += qty;
        } else {
          map.set(pid, { name, quantity: qty });
        }
      });

      return Array.from(map.values())
        .sort((a, b) => b.quantity - a.quantity)
        .slice(0, 5);
    },
    staleTime: 5 * 60 * 1000,
  });

  // Query 6: Top 5 sellers
  const topSellersQuery = useQuery({
    queryKey: ['admin', 'dashboard', 'top-sellers'],
    queryFn: async (): Promise<TopSellerEntry[]> => {
      const since = daysAgo(30);
      const { data } = await supabase
        .from('orders')
        .select('seller_id, total_amount')
        .gte('created_at', since);

      const map = new Map<string, number>();
      (data ?? []).forEach((r) => {
        if (!r.seller_id) return;
        map.set(r.seller_id, (map.get(r.seller_id) ?? 0) + (Number(r.total_amount) || 0));
      });

      const sorted = Array.from(map.entries())
        .sort(([, a], [, b]) => b - a)
        .slice(0, 5);

      // Batch lookup seller brand names
      const sellerIds = sorted.map(([id]) => id);
      let nameMap = new Map<string, string>();
      if (sellerIds.length > 0) {
        const { data: profiles } = await supabase
          .from('seller_profiles')
          .select('id, brand_name')
          .in('id', sellerIds);

        (profiles ?? []).forEach((p: { id: string; brand_name: string }) => {
          nameMap.set(p.id, p.brand_name);
        });
      }

      return sorted.map(([id, revenue]) => ({
        name: nameMap.get(id) ?? id,
        revenue,
      }));
    },
    staleTime: 5 * 60 * 1000,
  });

  const isLoading =
    summaryQuery.isLoading ||
    dailySalesQuery.isLoading ||
    monthlyRevenueQuery.isLoading ||
    funnelQuery.isLoading ||
    topProductsQuery.isLoading ||
    topSellersQuery.isLoading;

  return {
    summaryCards: summaryQuery.data,
    dailySales: dailySalesQuery.data ?? [],
    monthlyRevenue: monthlyRevenueQuery.data ?? [],
    funnel: funnelQuery.data ?? [],
    topProducts: topProductsQuery.data ?? [],
    topSellers: topSellersQuery.data ?? [],
    isLoading,
    refetch: () => {
      summaryQuery.refetch();
      dailySalesQuery.refetch();
      monthlyRevenueQuery.refetch();
      funnelQuery.refetch();
      topProductsQuery.refetch();
      topSellersQuery.refetch();
    },
  };
}
