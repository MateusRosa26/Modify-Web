import React, { useMemo, useState, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { supabase } from '@lib/supabase';
import { useSellerAnalyticsAdapter } from '@hooks/analytics/use-seller-analytics-adapter';
import { useAuthSupabase } from '@hooks/auth/use-auth-supabase';
import { type SellerOrder } from '@hooks/seller/use-seller-orders';
import { OrderCard } from '@components/orders/OrderCard';
import { useSellerCoupons } from '@hooks/seller/use-seller-coupons';
import { useSellerDashboardReviews } from '@hooks/seller/use-seller-dashboard-reviews';
import { useSellerProfile } from '@hooks/seller/use-seller-profile';
import { ApprovalStatusBanner } from './components/ApprovalStatusBanner';
import { formatCurrency, formatNumber, stripHtml } from '@utils/formatters';
import {
  FiDollarSign,
  FiShoppingBag,
  FiStar,
  FiTruck,
  FiBox,
  FiChevronDown,
  FiPlus,
  FiPackage,
  FiEye,
  FiTrendingUp,
  FiX,
  FiFileText,
  FiAlertTriangle,
  FiTag,
  FiEdit3,
  FiShoppingCart,
  FiClock,
  FiImage,
  FiAlignLeft,
  FiMapPin,
  FiUser,
} from 'react-icons/fi';
import s from './SellerDashboard.module.css';

const statusLabels: Record<string, string> = {
  PENDING_PAYMENT: 'Aguardando Pagamento',
  PAYMENT_CONFIRMED: 'Pagamento Confirmado',
  READY_TO_SHIP: 'Pronto para envio',
  IN_PRODUCTION: 'Em produção',
  LABEL_GENERATED: 'Etiqueta Gerada',
  LABEL_EXPIRED: 'Etiqueta Expirada',
  SHIPPED: 'Postado',
  DELIVERED: 'Concluído',
  COMPLETED: 'Concluído',
  CANCELLED: 'Cancelado',
  REFUNDED: 'Reembolsado',
  DISPUTED: 'Em Disputa',
};

// --- Dismiss logic (localStorage) ---
type DismissedMap = Record<string, { count: number; at: number }>;

const DISMISS_KEY_PREFIX = 'modify-inicio-dismissed-';

function getDismissed(userId: string): DismissedMap {
  try {
    const raw = localStorage.getItem(DISMISS_KEY_PREFIX + userId);
    return raw ? JSON.parse(raw) : {};
  } catch {
    return {};
  }
}

function setDismissed(userId: string, map: DismissedMap) {
  localStorage.setItem(DISMISS_KEY_PREFIX + userId, JSON.stringify(map));
}

function isDismissed(dismissed: DismissedMap, key: string, currentCount: number): boolean {
  const entry = dismissed[key];
  if (!entry) return false;
  return entry.count === currentCount;
}

// --- Trend Arrow SVG ---
const TrendArrow: React.FC<{ direction: 'up' | 'down' }> = ({ direction }) => (
  <svg
    width="12"
    height="12"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="2.5"
    strokeLinecap="round"
    strokeLinejoin="round"
  >
    {direction === 'up' ? (
      <polyline points="18 15 12 9 6 15" />
    ) : (
      <polyline points="6 9 12 15 18 9" />
    )}
  </svg>
);

// --- KPI Card ---
interface KpiCardProps {
  icon: React.ReactNode;
  label: string;
  value: string;
  trend?: { value: number; isPercentage: boolean };
  subtitle?: string;
  previous?: string;
  current?: string;
}

const KpiCard: React.FC<KpiCardProps> = ({
  icon, label, value, trend, subtitle, previous, current,
}) => {
  const trendClass = trend
    ? trend.value > 0 ? s['kpi-trend--up']
      : trend.value < 0 ? s['kpi-trend--down']
        : s['kpi-trend--neutral']
    : '';

  return (
    <div className={s['kpi-card']}>
      <div className={s['kpi-icon']}>{icon}</div>
      <h3 className={s['kpi-label']}>{label}</h3>
      <p className={s['kpi-value']}>{value}</p>
      {trend && trend.value !== 0 ? (
        <div className={`${s['kpi-trend']} ${trendClass}`}>
          <TrendArrow direction={trend.value > 0 ? 'up' : 'down'} />
          {trend.isPercentage
            ? `${Math.abs(trend.value).toFixed(0)}%`
            : Math.abs(trend.value).toFixed(1)}
        </div>
      ) : trend && trend.value === 0 ? (
        <div className={`${s['kpi-trend']} ${s['kpi-trend--neutral']}`}>—</div>
      ) : null}
      {subtitle && <div className={s['kpi-subtitle']}>{subtitle}</div>}
      {previous && current && (
        <div className={s['kpi-transition']}>
          <span className={s['kpi-transition-prev']}>{previous}</span>
          <span className={s['kpi-transition-arrow']}>→</span>
          <span className={s['kpi-transition-curr']}>{current}</span>
        </div>
      )}
    </div>
  );
};

// --- Alert Item ---
interface AlertDetail {
  id: string;
  image?: string;
  label: string;
  meta?: string;
}

interface AlertDef {
  key: string;
  count: number;
  priority: number; // lower = more urgent
  icon: React.ReactNode;
  iconClass: string;
  itemClass: string;
  title: string;
  subtitle: string;
  route: string;
  details: AlertDetail[];
}

// --- Main Component ---
export const SellerDashboard: React.FC = () => {
  const navigate = useNavigate();
  const { user } = useAuthSupabase();

  const {
    stats, periodComparison, recentOrders, products, orders,
    isLoading, error,
  } = useSellerAnalyticsAdapter('30d');

  // External hooks for alerts
  const { coupons } = useSellerCoupons();
  const { reviews } = useSellerDashboardReviews();
  const { sellerProfile } = useSellerProfile();

  // Query: orders without invoices (shippable statuses)
  const { data: ordersWithoutInvoice = [] } = useQuery<string[]>({
    queryKey: ['orders-without-invoice', user?.id],
    queryFn: async () => {
      if (!user?.id) return [];
      const { data: sp } = await supabase
        .from('seller_profiles').select('id').eq('user_id', user.id).single();
      if (!sp) return [];
      // Só alertar pedidos com mais de 1 dia (não alarmar com pedidos recém-chegados)
      const oneDayAgo = new Date();
      oneDayAgo.setDate(oneDayAgo.getDate() - 1);
      const { data: shippableOrders } = await supabase
        .from('orders').select('id')
        .eq('seller_id', sp.id)
        .in('status', ['PAYMENT_CONFIRMED', 'IN_PRODUCTION', 'READY_TO_SHIP'])
        .lt('created_at', oneDayAgo.toISOString());
      if (!shippableOrders?.length) return [];
      const { data: invoices } = await supabase
        .from('order_invoices').select('order_id')
        .in('order_id', shippableOrders.map(o => o.id))
        .eq('is_active', true);
      const invoicedIds = new Set((invoices || []).map((i: any) => i.order_id));
      return shippableOrders.filter(o => !invoicedIds.has(o.id)).map(o => o.id);
    },
    enabled: !!user?.id,
    staleTime: 60_000,
  });

  // --- Derive alert items ---
  const lowStockItems = useMemo(() => {
    if (!products?.length) return [];
    return products.filter((p: any) => {
      const qty = Number(p.stock_quantity ?? p.total_stock ?? 0);
      return qty > 0 && qty < 5;
    });
  }, [products]);

  const outOfStockItems = useMemo(() => {
    if (!products?.length) return [];
    return products.filter((p: any) => {
      const qty = Number(p.stock_quantity ?? p.total_stock ?? 0);
      return qty === 0 && p.status === 'ACTIVE';
    });
  }, [products]);

  const draftProductItems = useMemo(() => {
    if (!products?.length) return [];
    return products.filter((p: any) => p.status === 'DRAFT');
  }, [products]);

  const disputedOrders = useMemo(() => {
    if (!orders?.length) return [];
    return orders.filter((o: any) => o.status === 'DISPUTED');
  }, [orders]);

  const expiredLabelOrders = useMemo(() => {
    if (!orders?.length) return [];
    return orders.filter((o: any) => o.status === 'LABEL_EXPIRED');
  }, [orders]);

  const expiringCoupons = useMemo(() => {
    if (!coupons?.length) return [];
    const now = new Date();
    const fiveDaysFromNow = new Date(now.getTime() + 5 * 24 * 60 * 60 * 1000);
    return coupons.filter((c: any) => {
      if (!c.is_active || !c.valid_until) return false;
      const validUntil = new Date(c.valid_until);
      return validUntil > now && validUntil <= fiveDaysFromNow;
    });
  }, [coupons]);


  const lowRatingReviews = useMemo(() => {
    if (!reviews?.length) return [];
    const sevenDaysAgo = new Date();
    sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 7);
    return reviews.filter((r: any) => {
      if (r.rating > 2) return false;
      const createdAt = new Date(r.created_at);
      return createdAt >= sevenDaysAgo;
    });
  }, [reviews]);

  // Pedidos sem postar há mais de 2 dias (pagos mas não enviados)
  const notShippedOrders = useMemo(() => {
    if (!orders?.length) return [];
    const twoDaysAgo = new Date();
    twoDaysAgo.setDate(twoDaysAgo.getDate() - 2);
    const preShipStatuses = ['PAYMENT_CONFIRMED', 'IN_PRODUCTION', 'READY_TO_SHIP', 'LABEL_GENERATED'];
    return orders.filter((o: any) =>
      preShipStatuses.includes(o.status) && new Date(o.created_at) < twoDaysAgo
    );
  }, [orders]);

  // Produtos ativos sem imagem
  const noImageProducts = useMemo(() => {
    if (!products?.length) return [];
    return products.filter((p: any) => {
      if (p.status !== 'ACTIVE') return false;
      const imgs = p.images ?? p.product_images ?? [];
      return imgs.length === 0;
    });
  }, [products]);

  // Produtos ativos sem descrição
  const noDescriptionProducts = useMemo(() => {
    if (!products?.length) return [];
    return products.filter((p: any) => {
      if (p.status !== 'ACTIVE') return false;
      const desc = p.description ?? '';
      return desc.trim().length === 0;
    });
  }, [products]);

  // Configuração: endereço de envio ausente
  const { data: hasShippingAddress } = useQuery({
    queryKey: ['seller-has-address', user?.id],
    queryFn: async () => {
      if (!user?.id) return true;
      const { data: sp } = await supabase
        .from('seller_profiles').select('id').eq('user_id', user.id).single();
      if (!sp) return true;
      const { data } = await supabase
        .from('seller_addresses').select('id').eq('seller_id', sp.id).limit(1);
      return (data?.length ?? 0) > 0;
    },
    enabled: !!user?.id,
    staleTime: 300_000,
  });

  // Configuração: perfil da loja incompleto + carrinho abandonado
  const { data: profileChecks } = useQuery({
    queryKey: ['seller-profile-checks', user?.id],
    queryFn: async () => {
      if (!user?.id) return { profileComplete: true, cartRecoveryEnabled: true };
      const { data } = await supabase
        .from('seller_profiles')
        .select('brand_name, bio, profile_image, abandoned_cart_coupon_enabled')
        .eq('user_id', user.id)
        .single();
      if (!data) return { profileComplete: true, cartRecoveryEnabled: true };
      return {
        profileComplete: !!(data.brand_name?.trim() && data.bio?.trim() && data.profile_image?.trim()),
        cartRecoveryEnabled: !!data.abandoned_cart_coupon_enabled,
      };
    },
    enabled: !!user?.id,
    staleTime: 300_000,
  });
  const storeProfileComplete = profileChecks?.profileComplete ?? true;
  const cartRecoveryEnabled = profileChecks?.cartRecoveryEnabled ?? true;

  // --- Dismiss state ---
  const [dismissed, setDismissedState] = useState<DismissedMap>(() =>
    getDismissed(user?.id ?? '')
  );

  const dismissAlert = useCallback((key: string, count: number) => {
    const updated = { ...dismissed, [key]: { count, at: Date.now() } };
    setDismissedState(updated);
    setDismissed(user?.id ?? '', updated);
  }, [dismissed, user?.id]);

  // --- Detail helpers ---
  const getProductImage = (p: any): string | undefined => {
    const imgs = p.images ?? p.product_images ?? [];
    const primary = imgs.find((i: any) => i.is_primary);
    return (primary?.image || imgs[0]?.image) ?? undefined;
  };

  const getProductName = (p: any): string => {
    const name = p.name ?? '';
    return stripHtml(name) || 'Produto sem nome';
  };

  // --- Build alert list ---
  const allAlerts: AlertDef[] = useMemo(() => {
    const list: AlertDef[] = [];

    // P1 — Urgente (vermelho)
    if (disputedOrders.length > 0) {
      list.push({
        key: 'disputed-orders', count: disputedOrders.length, priority: 1,
        icon: <FiAlertTriangle size={18} />,
        iconClass: s['alert-icon--danger'], itemClass: s['alert-item--danger'],
        title: `${disputedOrders.length} pedido${disputedOrders.length > 1 ? 's' : ''} em disputa`,
        subtitle: 'Responder com evidências',
        route: '/vendedor/pedidos?status=DISPUTED',
        details: disputedOrders.slice(0, 3).map((o: any) => ({
          id: o.id,
          image: o.first_product_image,
          label: `Pedido #${o.order_number}`,
          meta: o.customer_name ? `${o.customer_name} · ${formatCurrency(o.total_amount)}` : formatCurrency(o.total_amount),
        })),
      });
    }

    if (hasShippingAddress === false) {
      list.push({
        key: 'no-shipping-address', count: 1, priority: 2,
        icon: <FiMapPin size={18} />,
        iconClass: s['alert-icon--danger'], itemClass: s['alert-item--danger'],
        title: 'Endereço de envio não configurado',
        subtitle: 'Necessário para gerar etiquetas',
        route: '/vendedor/dados-pessoais',
        details: [],
      });
    }

    if (outOfStockItems.length > 0) {
      list.push({
        key: 'out-of-stock', count: outOfStockItems.length, priority: 3,
        icon: <FiBox size={18} />,
        iconClass: s['alert-icon--danger'], itemClass: s['alert-item--danger'],
        title: `${outOfStockItems.length} produto${outOfStockItems.length > 1 ? 's' : ''} sem estoque`,
        subtitle: 'Reabastecer ou desativar',
        route: '/vendedor/estoque',
        details: outOfStockItems.slice(0, 3).map((p: any) => ({
          id: p.id,
          image: getProductImage(p),
          label: getProductName(p),
          meta: '0 un.',
        })),
      });
    }

    // P2 — Ação necessária (peach/ambar)
    if (notShippedOrders.length > 0) {
      list.push({
        key: 'not-shipped', count: notShippedOrders.length, priority: 4,
        icon: <FiClock size={18} />,
        iconClass: s['alert-icon--warning'], itemClass: s['alert-item--warning'],
        title: `${notShippedOrders.length} pedido${notShippedOrders.length > 1 ? 's' : ''} sem postagem há mais de 2 dias`,
        subtitle: 'Embalar e postar nos Correios',
        route: '/vendedor/pedidos',
        details: notShippedOrders.slice(0, 3).map((o: any) => ({
          id: o.id,
          image: o.first_product_image,
          label: `Pedido #${o.order_number}`,
          meta: o.customer_name ? `${o.customer_name} · ${formatCurrency(o.total_amount)}` : formatCurrency(o.total_amount),
        })),
      });
    }

    if (expiredLabelOrders.length > 0) {
      list.push({
        key: 'expired-labels', count: expiredLabelOrders.length, priority: 5,
        icon: <FiFileText size={18} />,
        iconClass: s['alert-icon--warning'], itemClass: s['alert-item--warning'],
        title: expiredLabelOrders.length === 1
          ? '1 etiqueta de envio expirada'
          : `${expiredLabelOrders.length} etiquetas de envio expiradas`,
        subtitle: 'Solicitar nova etiqueta',
        route: '/vendedor/pedidos?status=LABEL_EXPIRED',
        details: expiredLabelOrders.slice(0, 3).map((o: any) => ({
          id: o.id,
          image: o.first_product_image,
          label: `Pedido #${o.order_number}`,
          meta: o.customer_name ? `${o.customer_name} · ${formatCurrency(o.total_amount)}` : formatCurrency(o.total_amount),
        })),
      });
    }

    if (ordersWithoutInvoice.length > 0) {
      list.push({
        key: 'missing-invoice', count: ordersWithoutInvoice.length, priority: 6,
        icon: <FiFileText size={18} />,
        iconClass: s['alert-icon--orders'], itemClass: s['alert-item--orders'],
        title: `${ordersWithoutInvoice.length} pedido${ordersWithoutInvoice.length > 1 ? 's' : ''} sem nota fiscal`,
        subtitle: 'Anexar NF-e antes de postar',
        route: '/vendedor/pedidos',
        details: ordersWithoutInvoice.slice(0, 3).map((orderId: string) => {
          const o = (orders || []).find((ord: any) => ord.id === orderId);
          return {
            id: orderId,
            image: o?.first_product_image,
            label: o ? `Pedido #${o.order_number}` : 'Pedido',
            meta: o ? (o.customer_name ? `${o.customer_name} · ${formatCurrency(o.total_amount)}` : formatCurrency(o.total_amount)) : undefined,
          };
        }),
      });
    }

    // P3 — Atenção (ambar)
    if (lowStockItems.length > 0) {
      list.push({
        key: 'low-stock', count: lowStockItems.length, priority: 7,
        icon: <FiBox size={18} />,
        iconClass: s['alert-icon--stock'], itemClass: s['alert-item--stock'],
        title: `${lowStockItems.length} produto${lowStockItems.length > 1 ? 's' : ''} com estoque baixo`,
        subtitle: 'Menos de 5 unidades',
        route: '/vendedor/estoque',
        details: lowStockItems.slice(0, 3).map((p: any) => ({
          id: p.id,
          image: getProductImage(p),
          label: getProductName(p),
          meta: `${Number(p.stock_quantity ?? p.total_stock ?? 0)} un.`,
        })),
      });
    }

    if (lowRatingReviews.length > 0) {
      list.push({
        key: 'low-ratings', count: lowRatingReviews.length, priority: 8,
        icon: <FiStar size={18} />,
        iconClass: s['alert-icon--warning'], itemClass: s['alert-item--warning'],
        title: lowRatingReviews.length === 1
          ? '1 avaliação baixa recente'
          : `${lowRatingReviews.length} avaliações baixas recentes`,
        subtitle: 'Nos últimos 7 dias',
        route: '/vendedor/avaliacoes',
        details: lowRatingReviews.slice(0, 3).map((r: any) => ({
          id: r.id,
          image: r.product_image || undefined,
          label: r.product_name || 'Produto',
          meta: `${'★'.repeat(r.rating)}${'☆'.repeat(5 - r.rating)} — ${(r.content || '').slice(0, 60)}${(r.content || '').length > 60 ? '...' : ''}`,
        })),
      });
    }

    if (expiringCoupons.length > 0) {
      list.push({
        key: 'expiring-coupons', count: expiringCoupons.length, priority: 9,
        icon: <FiTag size={18} />,
        iconClass: s['alert-icon--warning'], itemClass: s['alert-item--warning'],
        title: expiringCoupons.length === 1
          ? '1 cupom expira em breve'
          : `${expiringCoupons.length} cupons expiram em breve`,
        subtitle: 'Vence nos próximos 5 dias',
        route: '/vendedor/cupons',
        details: expiringCoupons.slice(0, 3).map((c: any) => ({
          id: c.id,
          label: c.code,
          meta: `Expira ${new Date(c.valid_until).toLocaleDateString('pt-BR')}`,
        })),
      });
    }

    // P4 — Melhoria (azul/ambar)
    if (noImageProducts.length > 0) {
      list.push({
        key: 'no-image', count: noImageProducts.length, priority: 11,
        icon: <FiImage size={18} />,
        iconClass: s['alert-icon--warning'], itemClass: s['alert-item--warning'],
        title: `${noImageProducts.length} produto${noImageProducts.length > 1 ? 's' : ''} sem foto`,
        subtitle: 'Produtos com foto vendem mais',
        route: '/vendedor/produtos',
        details: noImageProducts.slice(0, 3).map((p: any) => ({
          id: p.id,
          label: getProductName(p),
          meta: p.status === 'ACTIVE' ? 'Ativo · sem foto' : p.status,
        })),
      });
    }

    if (noDescriptionProducts.length > 0) {
      list.push({
        key: 'no-description', count: noDescriptionProducts.length, priority: 12,
        icon: <FiAlignLeft size={18} />,
        iconClass: s['alert-icon--info'], itemClass: s['alert-item--info'],
        title: `${noDescriptionProducts.length} produto${noDescriptionProducts.length > 1 ? 's' : ''} sem descrição`,
        subtitle: 'Descrição melhora a conversão e o SEO',
        route: '/vendedor/produtos',
        details: noDescriptionProducts.slice(0, 3).map((p: any) => ({
          id: p.id,
          image: getProductImage(p),
          label: getProductName(p),
          meta: 'Sem descrição',
        })),
      });
    }

    if (draftProductItems.length > 0) {
      list.push({
        key: 'draft-products', count: draftProductItems.length, priority: 13,
        icon: <FiEdit3 size={18} />,
        iconClass: s['alert-icon--info'], itemClass: s['alert-item--info'],
        title: `${draftProductItems.length} produto${draftProductItems.length > 1 ? 's' : ''} em rascunho`,
        subtitle: 'Completar e publicar',
        route: '/vendedor/produtos',
        details: draftProductItems.slice(0, 3).map((p: any) => ({
          id: p.id,
          image: getProductImage(p),
          label: getProductName(p),
          meta: 'Rascunho',
        })),
      });
    }

    if (!cartRecoveryEnabled) {
      list.push({
        key: 'cart-recovery', count: 1, priority: 10,
        icon: <FiShoppingCart size={18} />,
        iconClass: s['alert-icon--info'], itemClass: s['alert-item--info'],
        title: 'Recuperação de carrinho abandonado desativada',
        subtitle: 'Ative e recupere vendas automaticamente',
        route: '/vendedor/cupons',
        details: [],
      });
    }

    if (storeProfileComplete === false) {
      list.push({
        key: 'incomplete-profile', count: 1, priority: 15,
        icon: <FiUser size={18} />,
        iconClass: s['alert-icon--info'], itemClass: s['alert-item--info'],
        title: 'Complete o perfil da sua loja',
        subtitle: 'Falta nome, bio ou foto de perfil',
        route: '/vendedor/configuracoes-da-loja',
        details: [],
      });
    }

    // Sort by priority
    list.sort((a, b) => a.priority - b.priority);
    return list;
  }, [disputedOrders, hasShippingAddress, outOfStockItems, notShippedOrders,
      expiredLabelOrders, ordersWithoutInvoice, orders, lowStockItems,
      lowRatingReviews, expiringCoupons, noImageProducts,
      noDescriptionProducts, draftProductItems, cartRecoveryEnabled,
      storeProfileComplete]);

  // Filter out dismissed, then limit to 4
  const MAX_VISIBLE = 4;
  const nonDismissedAlerts = useMemo(() =>
    allAlerts.filter(a => !isDismissed(dismissed, a.key, a.count)),
    [allAlerts, dismissed]
  );
  const visibleAlerts = nonDismissedAlerts.slice(0, MAX_VISIBLE);
  const hiddenCount = nonDismissedAlerts.length - visibleAlerts.length;
  const hasAlerts = visibleAlerts.length > 0;
  const [showAllAlerts, setShowAllAlerts] = useState(false);
  const [expandedAlert, setExpandedAlert] = useState<string | null>(null);
  const displayedAlerts = showAllAlerts ? nonDismissedAlerts : visibleAlerts;

  if (isLoading) {
    return (
      <div className={s['dashboard-loading']}>
        <div className="loading-spinner"></div>
        <h2>Carregando...</h2>
      </div>
    );
  }

  if (error) {
    return (
      <div className={s['dashboard-error']}>
        <h2>Erro ao carregar</h2>
        <p>{error.message}</p>
      </div>
    );
  }

  const growth = periodComparison?.growthPct;
  const prev = periodComparison?.previous;
  const curr = periodComparison?.current;

  return (
    <div className={s['seller-dashboard']}>
      {sellerProfile && (
        <ApprovalStatusBanner
          status={sellerProfile.approval_status}
          rejectionReason={sellerProfile.rejection_reason}
        />
      )}

      {/* Header */}
      <div className={s['dashboard-header']}>
        <h1>Início</h1>
        <button
          type="button"
          className={s['btn-new-product']}
          onClick={() => navigate('/vendedor/produtos/novo')}
        >
          <FiPlus size={18} />
          Novo Produto
        </button>
      </div>

      {/* KPIs */}
      <div className={s['kpi-grid']}>
        <KpiCard
          icon={<FiEye size={24} />}
          label="Visitas"
          value={formatNumber(stats?.visits ?? 0)}
          trend={{ value: growth?.productViews ?? 0, isPercentage: true }}
          previous={formatNumber((prev?.productViews ?? 0) + (prev?.storeViews ?? 0))}
          current={formatNumber((curr?.productViews ?? 0) + (curr?.storeViews ?? 0))}
        />
        <KpiCard
          icon={<FiTrendingUp size={24} />}
          label="Conversão"
          value={`${(stats?.conversion ?? 0).toFixed(1)}%`}
          trend={{ value: growth?.conversion ?? 0, isPercentage: false }}
          previous={`${(prev?.conversion ?? 0).toFixed(1)}%`}
          current={`${(curr?.conversion ?? 0).toFixed(1)}%`}
        />
        <KpiCard
          icon={<FiShoppingBag size={24} />}
          label="Vendas"
          value={formatNumber(stats?.totalOrders ?? 0)}
          trend={{ value: growth?.salesCount ?? 0, isPercentage: true }}
          previous={String(prev?.salesCount ?? 0)}
          current={String(curr?.salesCount ?? 0)}
        />
        <KpiCard
          icon={<FiDollarSign size={24} />}
          label="Receita"
          value={formatCurrency(stats?.totalSales ?? 0)}
          trend={{ value: growth?.salesRevenue ?? 0, isPercentage: true }}
          previous={formatCurrency(prev?.salesRevenue ?? 0)}
          current={formatCurrency(curr?.salesRevenue ?? 0)}
        />
        <KpiCard
          icon={<FiStar size={24} />}
          label="Avaliação"
          value={stats?.rating != null && stats.rating > 0 ? stats.rating.toFixed(1) : '—'}
          trend={
            stats?.rating != null && stats.rating > 0
              ? { value: growth?.rating ?? 0, isPercentage: false }
              : undefined
          }
          previous={prev?.rating != null && prev.rating > 0 ? prev.rating.toFixed(1) : undefined}
          current={curr?.rating != null && curr.rating > 0 ? curr.rating.toFixed(1) : undefined}
        />
        <KpiCard
          icon={<FiTruck size={24} />}
          label="Pedidos Pendentes"
          value={formatNumber(stats?.pendingOrders ?? 0)}
          subtitle="aguardando envio"
        />
      </div>

      {/* Content: Alerts + Orders */}
      <div className={s['content-grid']}>
        {/* Ações Pendentes */}
        {hasAlerts && (
          <div className={s['section-card']}>
            <div className={s['section-header']}>
              <h3>Ações Pendentes</h3>
              <div className={s['section-header-actions']}>
                <button
                  type="button"
                  className={s['section-header-link']}
                  onClick={() => {
                    const updated = { ...dismissed };
                    nonDismissedAlerts.forEach(a => { updated[a.key] = { count: a.count, at: Date.now() }; });
                    setDismissedState(updated);
                    setDismissed(user?.id ?? '', updated);
                  }}
                >
                  Limpar todas
                </button>
                <span className={s['section-header-badge']}>{nonDismissedAlerts.length}</span>
              </div>
            </div>
            <div className={s['alert-list']}>
              {displayedAlerts.map((alert) => {
                const isExpanded = expandedAlert === alert.key;
                const hasDetails = alert.details.length > 0;

                return (
                  <div key={alert.key} className={s['alert-item-wrapper']}>
                    <div
                      className={`${s['alert-item']} ${alert.itemClass}`}
                      onClick={() => {
                        if (hasDetails) {
                          setExpandedAlert(isExpanded ? null : alert.key);
                        } else {
                          navigate(alert.route);
                        }
                      }}
                      role="button"
                      tabIndex={0}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault();
                          if (hasDetails) {
                            setExpandedAlert(isExpanded ? null : alert.key);
                          } else {
                            navigate(alert.route);
                          }
                        }
                      }}
                    >
                      <span className={`${s['alert-icon']} ${alert.iconClass}`}>
                        {alert.icon}
                      </span>
                      <div className={s['alert-content']}>
                        <div className={s['alert-title']}>{alert.title}</div>
                        <div className={s['alert-subtitle']}>{alert.subtitle}</div>
                      </div>
                      <button
                        type="button"
                        className={s['alert-dismiss']}
                        title="Dispensar"
                        onClick={(e) => {
                          e.stopPropagation();
                          dismissAlert(alert.key, alert.count);
                        }}
                      >
                        <FiX size={14} />
                      </button>
                      <FiChevronDown
                        size={16}
                        className={`${s['alert-chevron']} ${isExpanded ? s['alert-chevron--expanded'] : ''}`}
                      />
                    </div>
                    {isExpanded && hasDetails && (
                      <div className={s['alert-details']}>
                        {alert.details.map((detail) => (
                          <div key={detail.id} className={s['alert-detail-item']}>
                            {detail.image && (
                              <img
                                src={detail.image}
                                alt=""
                                className={s['alert-detail-image']}
                              />
                            )}
                            {!detail.image && (
                              <div className={s['alert-detail-placeholder']}>
                                <FiPackage size={16} />
                              </div>
                            )}
                            <div className={s['alert-detail-text']}>
                              <span className={s['alert-detail-label']}>{detail.label}</span>
                              {detail.meta && <span className={s['alert-detail-meta']}>{detail.meta}</span>}
                            </div>
                          </div>
                        ))}
                        {alert.count > 3 && (
                          <button
                            type="button"
                            className={s['alert-detail-more']}
                            onClick={() => navigate(alert.route)}
                          >
                            Ver todos no painel →
                          </button>
                        )}
                      </div>
                    )}
                  </div>
                );
              })}
              {hiddenCount > 0 && !showAllAlerts && (
                <button
                  type="button"
                  className={s['alert-show-more']}
                  onClick={() => setShowAllAlerts(true)}
                >
                  Ver todas ({hiddenCount} restante{hiddenCount > 1 ? 's' : ''})
                </button>
              )}
              {showAllAlerts && nonDismissedAlerts.length > MAX_VISIBLE && (
                <button
                  type="button"
                  className={s['alert-show-more']}
                  onClick={() => setShowAllAlerts(false)}
                >
                  Mostrar menos
                </button>
              )}
            </div>
          </div>
        )}

        {/* Pedidos Recentes */}
        <div className={s['section-card']}>
          <div className={s['section-header']}>
            <h3>Pedidos Recentes</h3>
            <button
              type="button"
              className={s['section-header-link']}
              onClick={() => navigate('/vendedor/pedidos')}
            >
              Ver todos →
            </button>
          </div>
          <div className={s['section-body']}>
            {recentOrders && recentOrders.length > 0 ? (
              <div className={s['orders-list']}>
                {recentOrders.map((order) => (
                  <OrderCard
                    key={order.id}
                    order={order as SellerOrder}
                    onViewDetails={(o) => navigate(`/vendedor/pedidos?orderId=${o.id}`)}
                    statusLabels={statusLabels}
                  />
                ))}
              </div>
            ) : (
              <div className={s['empty-state']}>
                <FiPackage className={s['empty-state-icon']} size={40} />
                <p className={s['empty-state-title']}>Ainda não há pedidos</p>
                <p className={s['empty-state-text']}>
                  Os pedidos aparecerão aqui quando os clientes comprarem.
                </p>
                <button
                  type="button"
                  className={s['btn-empty-state']}
                  onClick={() => navigate('/vendedor/produtos/novo')}
                >
                  Cadastrar primeiro produto
                </button>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
