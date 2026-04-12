# Seller Início Page Redesign — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Replace the 12-KPI seller home page with a focused operations center: 4 KPIs with trends + pending actions alerts + recent orders with full OrderCard actions.

**Architecture:** Rewrite `SellerDashboard.tsx` and its CSS module. No new hooks or components — consume existing `useSellerAnalyticsAdapter` (fixed at 30d) and `OrderCard`. Derive low-stock alerts from the `products` array already returned by the hook.

**Tech Stack:** React 19, TypeScript, CSS Modules, react-icons/fi, existing `useSellerAnalyticsAdapter` hook, existing `OrderCard` component.

**Spec:** `docs/superpowers/specs/2026-04-04-seller-inicio-redesign.md`

---

## File Map

| File | Action | Responsibility |
|------|--------|---------------|
| `src/pages/seller/dashboard/SellerDashboard.tsx` | Rewrite | Page component: 4 KPIs, alerts section, recent orders |
| `src/pages/seller/dashboard/SellerDashboard.module.css` | Rewrite | All styles: KPI grid, alerts, content grid, responsive breakpoints |

No new files. No modifications to `OrderCard`, `useSellerAnalyticsAdapter`, or any other existing file.

---

### Task 1: Rewrite the CSS Module

**Files:**
- Rewrite: `src/pages/seller/dashboard/SellerDashboard.module.css`

This task replaces the 1133-line CSS file with a focused stylesheet covering only the new layout. We do CSS first so the component can reference real class names.

- [ ] **Step 1: Read the current CSS file to understand which classes are reused by other components**

Run: review imports of `SellerDashboard.module.css` — since it's a CSS module imported as `s`, classes are scoped. No external consumers. Safe to rewrite entirely.

- [ ] **Step 2: Write the new CSS module**

Replace the entire contents of `src/pages/seller/dashboard/SellerDashboard.module.css` with:

```css
/* SellerDashboard — Início (Operations Center) */

/* === Page Container === */
.seller-dashboard {
  min-height: 100vh;
  background: #f8fafc;
  padding: 32px;
  font-family: inherit;
  width: 100%;
  max-width: 100%;
  box-sizing: border-box;
  overflow-x: hidden;
}

/* === Header === */
.dashboard-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 32px;
  flex-wrap: wrap;
  gap: 16px;
}

.dashboard-header h1 {
  font-size: 28px;
  font-weight: 700;
  color: #1a202c;
  margin: 0;
}

.btn-new-product {
  display: flex;
  align-items: center;
  gap: 8px;
  background: #e6a57e;
  color: white;
  border: none;
  padding: 12px 24px;
  border-radius: 8px;
  font-weight: 600;
  font-size: 14px;
  cursor: pointer;
  transition: all 0.2s;
  box-shadow: 0 2px 8px rgba(230, 165, 126, 0.25);
}

.btn-new-product:hover {
  background: #d4946b;
  transform: translateY(-1px);
}

/* === KPI Grid === */
.kpi-grid {
  display: grid;
  grid-template-columns: repeat(4, 1fr);
  gap: 20px;
  margin-bottom: 24px;
}

.kpi-card {
  background: white;
  border-radius: 12px;
  padding: 20px 16px;
  box-shadow: 0 1px 3px rgba(0, 0, 0, 0.08);
  border: 1px solid #e2e8f0;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  text-align: center;
  transition: all 0.2s;
}

.kpi-card:hover {
  transform: translateY(-2px);
  box-shadow: 0 4px 12px rgba(0, 0, 0, 0.12);
}

.kpi-icon {
  color: #e6a57e;
  margin-bottom: 8px;
  flex-shrink: 0;
}

.kpi-label {
  font-size: 10px;
  font-weight: 600;
  color: #718096;
  margin: 0 0 6px;
  text-transform: uppercase;
  letter-spacing: 0.5px;
}

.kpi-value {
  font-size: 20px;
  font-weight: 700;
  color: #2b2b2b;
  margin: 0 0 6px;
  line-height: 1;
}

.kpi-trend {
  display: flex;
  align-items: center;
  gap: 4px;
  font-size: 11px;
  font-weight: 600;
}

.kpi-trend--up {
  color: #16a34a;
}

.kpi-trend--down {
  color: #b45309;
}

.kpi-trend--neutral {
  color: #718096;
}

.kpi-subtitle {
  font-size: 11px;
  font-weight: 500;
  color: #b45309;
}

.kpi-transition {
  display: flex;
  align-items: center;
  gap: 4px;
  font-size: 10px;
  margin-top: 6px;
  padding-top: 6px;
  border-top: 1px solid #f0f0f0;
  width: 100%;
  justify-content: center;
}

.kpi-transition-prev {
  color: #a3a3a3;
}

.kpi-transition-arrow {
  color: #d4d4d4;
}

.kpi-transition-curr {
  color: #525252;
  font-weight: 600;
}

/* === Content Grid (Alerts + Orders) === */
.content-grid {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 24px;
  align-items: start;
}

.content-grid--full {
  grid-template-columns: 1fr;
}

/* === Section Card (shared by Alerts and Orders) === */
.section-card {
  background: white;
  border-radius: 12px;
  box-shadow: 0 1px 3px rgba(0, 0, 0, 0.08);
  border: 1px solid #e2e8f0;
  display: flex;
  flex-direction: column;
}

.section-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 20px 24px;
  border-bottom: 1px solid #e2e8f0;
  background: #f8fafc;
  border-radius: 12px 12px 0 0;
}

.section-header h3 {
  font-size: 16px;
  font-weight: 600;
  color: #1a202c;
  margin: 0;
}

.section-header-badge {
  background: rgba(230, 165, 126, 0.15);
  color: #c4845c;
  font-size: 11px;
  font-weight: 600;
  padding: 3px 10px;
  border-radius: 9999px;
}

.section-header-link {
  background: none;
  border: none;
  color: #718096;
  font-weight: 500;
  cursor: pointer;
  font-size: 13px;
  padding: 0;
  transition: color 0.2s;
}

.section-header-link:hover {
  color: #e6a57e;
}

.section-body {
  padding: 24px;
  display: flex;
  flex-direction: column;
  gap: 12px;
}

/* === Alert Items === */
.alert-list {
  display: flex;
  flex-direction: column;
}

.alert-item {
  display: flex;
  align-items: center;
  gap: 14px;
  padding: 16px 20px;
  cursor: pointer;
  transition: background 0.15s;
  border-bottom: 1px solid #f5f5f5;
  text-decoration: none;
  color: inherit;
}

.alert-item:last-child {
  border-bottom: none;
}

.alert-item:hover {
  background: #fafbfc;
}

.alert-item--orders {
  border-left: 3px solid #e6a57e;
}

.alert-item--stock {
  border-left: 3px solid #b45309;
}

.alert-icon {
  flex-shrink: 0;
}

.alert-icon--orders {
  color: #c4845c;
}

.alert-icon--stock {
  color: #b45309;
}

.alert-content {
  flex: 1;
  min-width: 0;
}

.alert-title {
  font-size: 14px;
  font-weight: 600;
  color: #1a202c;
  margin-bottom: 2px;
}

.alert-subtitle {
  font-size: 12px;
  color: #718096;
}

.alert-chevron {
  color: #cbd5e0;
  flex-shrink: 0;
}

/* === Orders Section === */
.orders-list {
  display: flex;
  flex-direction: column;
  gap: 16px;
}

/* === Empty State === */
.empty-state {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  text-align: center;
  padding: 40px 24px;
  min-height: 200px;
}

.empty-state-icon {
  color: #cbd5e0;
  margin-bottom: 16px;
}

.empty-state-title {
  font-size: 16px;
  font-weight: 600;
  color: #475569;
  margin: 0 0 8px;
}

.empty-state-text {
  font-size: 14px;
  color: #94a3b8;
  margin: 0 0 20px;
  max-width: 280px;
}

.btn-empty-state {
  padding: 10px 20px;
  background: #e6a57e;
  border: none;
  border-radius: 8px;
  color: #fff;
  font-weight: 600;
  font-size: 14px;
  cursor: pointer;
  transition: all 0.2s;
}

.btn-empty-state:hover {
  background: #d4946b;
}

/* === Loading / Error === */
.dashboard-loading {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  min-height: 400px;
  gap: 16px;
}

.dashboard-error {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  min-height: 400px;
  gap: 16px;
  color: #e53e3e;
}

/* === Responsive === */

@media (max-width: 768px) {
  .seller-dashboard {
    padding: 16px;
    padding-top: 76px;
  }

  .dashboard-header {
    margin-bottom: 16px;
  }

  .dashboard-header h1 {
    font-size: 22px;
  }

  .btn-new-product {
    padding: 10px 16px;
    font-size: 13px;
  }

  .kpi-grid {
    grid-template-columns: 1fr 1fr;
    gap: 10px;
    margin-bottom: 16px;
  }

  .kpi-card {
    padding: 14px 10px;
  }

  .kpi-icon {
    margin-bottom: 6px;
  }

  .kpi-icon svg {
    width: 20px;
    height: 20px;
  }

  .kpi-label {
    font-size: 9px;
    margin-bottom: 4px;
  }

  .kpi-value {
    font-size: 16px;
    margin-bottom: 3px;
  }

  .kpi-trend {
    font-size: 10px;
  }

  .kpi-subtitle {
    font-size: 10px;
  }

  .kpi-transition {
    display: none;
  }

  .content-grid {
    grid-template-columns: 1fr;
    gap: 12px;
  }

  .section-header {
    padding: 14px 20px;
  }

  .section-header h3 {
    font-size: 15px;
  }

  .section-body {
    padding: 16px;
    gap: 10px;
  }

  .alert-item {
    padding: 14px 16px;
    gap: 12px;
  }

  .alert-title {
    font-size: 13px;
  }

  .orders-list {
    gap: 12px;
  }
}

@media (max-width: 640px) {
  .seller-dashboard {
    padding: 12px;
    padding-top: 72px;
  }

  .kpi-grid {
    gap: 8px;
  }

  .kpi-card {
    padding: 12px 8px;
  }

  .kpi-value {
    font-size: 15px;
  }
}

@media (max-width: 400px) {
  .seller-dashboard {
    padding: 10px;
    padding-top: 70px;
  }

  .kpi-grid {
    gap: 6px;
  }

  .kpi-card {
    padding: 10px 6px;
  }

  .kpi-value {
    font-size: 14px;
  }

  .dashboard-header h1 {
    font-size: 20px;
  }

  .btn-new-product {
    padding: 10px 14px;
    font-size: 12px;
  }
}
```

- [ ] **Step 3: Commit CSS**

```bash
git add src/pages/seller/dashboard/SellerDashboard.module.css
git commit -m "refactor(dashboard): rewrite inicio CSS module for new layout

Replace 1133-line CSS with focused stylesheet: 4-KPI grid,
alerts section, content grid with responsive breakpoints.
Desktop: 4-col KPIs + 2-col content. Mobile: 2x2 KPIs + stacked."
```

---

### Task 2: Rewrite the Page Component

**Files:**
- Rewrite: `src/pages/seller/dashboard/SellerDashboard.tsx`

- [ ] **Step 1: Write the new component**

Replace the entire contents of `src/pages/seller/dashboard/SellerDashboard.tsx` with:

```tsx
import React, { useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { useSellerAnalyticsAdapter } from '@hooks/analytics/use-seller-analytics-adapter';
import { type SellerOrder } from '@hooks/seller/use-seller-orders';
import { OrderCard } from '@components/orders/OrderCard';
import { formatCurrency, formatNumber } from '@utils/formatters';
import {
  FiDollarSign,
  FiShoppingBag,
  FiStar,
  FiTruck,
  FiBox,
  FiChevronRight,
  FiPlus,
  FiPackage,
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
  icon,
  label,
  value,
  trend,
  subtitle,
  previous,
  current,
}) => {
  const trendClass = trend
    ? trend.value > 0
      ? s['kpi-trend--up']
      : trend.value < 0
        ? s['kpi-trend--down']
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

// --- Main Component ---
export const SellerDashboard: React.FC = () => {
  const navigate = useNavigate();

  const {
    stats,
    periodComparison,
    recentOrders,
    products,
    isLoading,
    error,
  } = useSellerAnalyticsAdapter('30d');

  // Derive low-stock products
  const lowStockCount = useMemo(() => {
    if (!products?.length) return 0;
    return products.filter((p: any) => {
      const qty = Number((p as any).stock_quantity ?? (p as any).total_stock ?? 0);
      return qty > 0 && qty < 5;
    }).length;
  }, [products]);

  const hasAlerts = (stats?.pendingOrders ?? 0) > 0 || lowStockCount > 0;
  const alertCount = (((stats?.pendingOrders ?? 0) > 0 ? 1 : 0) + (lowStockCount > 0 ? 1 : 0));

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
          icon={<FiDollarSign size={24} />}
          label="Receita"
          value={formatCurrency(stats?.totalSales ?? 0)}
          trend={{ value: growth?.salesRevenue ?? 0, isPercentage: true }}
          previous={formatCurrency(prev?.salesRevenue ?? 0)}
          current={formatCurrency(curr?.salesRevenue ?? 0)}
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
          icon={<FiStar size={24} />}
          label="Avaliação"
          value={stats?.rating != null && stats.rating > 0 ? stats.rating.toFixed(1) : '—'}
          trend={
            stats?.rating != null && stats.rating > 0
              ? { value: growth?.rating ?? 0, isPercentage: false }
              : undefined
          }
          previous={
            prev?.rating != null && prev.rating > 0
              ? prev.rating.toFixed(1)
              : undefined
          }
          current={
            curr?.rating != null && curr.rating > 0
              ? curr.rating.toFixed(1)
              : undefined
          }
        />
        <KpiCard
          icon={<FiTruck size={24} />}
          label="Pedidos Pendentes"
          value={formatNumber(stats?.pendingOrders ?? 0)}
          subtitle="aguardando envio"
        />
      </div>

      {/* Content: Alerts + Orders */}
      <div
        className={`${s['content-grid']} ${!hasAlerts ? s['content-grid--full'] : ''}`}
      >
        {/* Ações Pendentes */}
        {hasAlerts && (
          <div className={s['section-card']}>
            <div className={s['section-header']}>
              <h3>Ações Pendentes</h3>
              <span className={s['section-header-badge']}>{alertCount}</span>
            </div>
            <div className={s['alert-list']}>
              {(stats?.pendingOrders ?? 0) > 0 && (
                <div
                  className={`${s['alert-item']} ${s['alert-item--orders']}`}
                  onClick={() => navigate('/vendedor/pedidos?status=READY_TO_SHIP')}
                  role="button"
                  tabIndex={0}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      navigate('/vendedor/pedidos?status=READY_TO_SHIP');
                    }
                  }}
                >
                  <FiTruck
                    size={18}
                    className={`${s['alert-icon']} ${s['alert-icon--orders']}`}
                  />
                  <div className={s['alert-content']}>
                    <div className={s['alert-title']}>
                      {stats!.pendingOrders} pedido{stats!.pendingOrders > 1 ? 's' : ''} aguardando
                      envio
                    </div>
                    <div className={s['alert-subtitle']}>Preparar e despachar</div>
                  </div>
                  <FiChevronRight size={16} className={s['alert-chevron']} />
                </div>
              )}
              {lowStockCount > 0 && (
                <div
                  className={`${s['alert-item']} ${s['alert-item--stock']}`}
                  onClick={() => navigate('/vendedor/produtos')}
                  role="button"
                  tabIndex={0}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      navigate('/vendedor/produtos');
                    }
                  }}
                >
                  <FiBox
                    size={18}
                    className={`${s['alert-icon']} ${s['alert-icon--stock']}`}
                  />
                  <div className={s['alert-content']}>
                    <div className={s['alert-title']}>
                      {lowStockCount} produto{lowStockCount > 1 ? 's' : ''} com estoque baixo
                    </div>
                    <div className={s['alert-subtitle']}>Menos de 5 unidades</div>
                  </div>
                  <FiChevronRight size={16} className={s['alert-chevron']} />
                </div>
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
```

- [ ] **Step 2: Verify the build compiles**

Run: `npm run build`
Expected: No TypeScript errors, build succeeds.

- [ ] **Step 3: Commit component**

```bash
git add src/pages/seller/dashboard/SellerDashboard.tsx
git commit -m "feat(dashboard): rewrite inicio as operations center

Replace 12-KPI grid + Top 5 + period selector with:
- 4 KPIs with trend comparison (Receita, Vendas, Avaliação, Pedidos Pendentes)
- Pending actions alerts (orders awaiting shipment, low stock)
- Recent orders using existing OrderCard with full actions
- Fixed 30d period, responsive layout (4-col→2x2, 2-col→stacked)"
```

---

### Task 3: Manual Smoke Test

**Files:** None (testing only)

- [ ] **Step 1: Start dev server and test desktop**

Run: `npm run dev`

Open `http://localhost:8080/vendedor/inicio` in a desktop browser. Verify:
1. Header shows "Início" + "Novo Produto" button
2. 4 KPI cards in a row: Receita, Vendas, Avaliação, Pedidos Pendentes
3. Each KPI with trend shows arrow + percentage/value + previous→current transition
4. "Pedidos Pendentes" shows amber "aguardando envio" subtitle (no trend arrow)
5. If pending orders exist: "Ações Pendentes" section with border-left alert
6. If low-stock products exist: second alert item with amber border
7. Pedidos Recentes section with OrderCard components showing all action buttons
8. Click "Novo Produto" → navigates to `/vendedor/produtos/novo`
9. Click pending orders alert → navigates to `/vendedor/pedidos?status=READY_TO_SHIP`
10. Click low stock alert → navigates to `/vendedor/produtos`

- [ ] **Step 2: Test mobile layout**

Resize browser to <768px width. Verify:
1. KPIs display in 2x2 grid
2. Previous→current transition line is hidden
3. Ações Pendentes stacks above Pedidos Recentes (single column)
4. OrderCard actions wrap properly on narrow screens

- [ ] **Step 3: Test empty states**

If possible (new seller account or no data):
1. KPIs show zeros with no trend arrows
2. If no alerts: Ações Pendentes section hidden, Pedidos Recentes takes full width
3. If no orders: empty state shows "Ainda não há pedidos" + "Cadastrar primeiro produto"

- [ ] **Step 4: Test loading and error states**

1. Slow network (DevTools throttling): loading spinner appears
2. If error occurs: error message displays properly
