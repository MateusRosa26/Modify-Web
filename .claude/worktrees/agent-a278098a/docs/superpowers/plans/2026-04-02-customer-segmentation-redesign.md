# Customer Segmentation Redesign — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Redesign da seção de segmentação de clientes do dashboard do vendedor com thresholds recalibrados para moda BR, novo layout visual (barra de saúde + cards agrupados), churn corrigido, receita por grupo, tooltips e presets diferenciados.

**Architecture:** Atualizar constants (thresholds, cores, grupos), hooks de dados (classificação, churn, receita por grupo), componente visual (layout completo novo), CSS, demo data e insights. Nenhum arquivo novo — apenas modificações em 7 arquivos existentes.

**Tech Stack:** React 19, TypeScript, CSS Modules, Supabase (read-only queries), react-icons/fi

**Spec:** `docs/superpowers/specs/2026-04-02-customer-segmentation-redesign.md`

**Visual Reference:** `.superpowers/brainstorm/191-1775139267/content/segmentation-approved.html`

---

## File Map

| Arquivo | Mudança |
|---------|---------|
| `src/hooks/dashboard/constants.ts` | Thresholds, cores, SEGMENT_MAP, health groups, campaign presets, helper de classificação |
| `src/hooks/dashboard/use-dashboard-customers.ts` | Usar novos thresholds/helper, churn corrigido, receita por grupo, interface com healthGroups |
| `src/hooks/dashboard/use-dashboard-insights.ts:276-289` | Usar novos thresholds/helper, corrigir atRiskCount |
| `src/components/dashboard/CustomerSegmentation.tsx` | Layout completo novo (barra + grupos + dividers + tooltips) |
| `src/components/dashboard/CustomerSegmentation.module.css` | CSS novo |
| `src/hooks/dashboard/use-demo-data.ts:373-443` | Segmentos very_distant, health groups, totais ajustados |
| `src/utils/insights/generate-segmentation-insights.ts` | Sem mudança (recebe dados já classificados) |

---

## Task 1: Atualizar Constants — Thresholds, Cores, Grupos e Helper

**Files:**
- Modify: `src/hooks/dashboard/constants.ts`

- [ ] **Step 1: Adicionar thresholds, health groups e helper de classificação**

Após o fechamento do `SEGMENT_MAP` (depois da linha 135, antes de `FUNNEL_COLORS`), adicionar:

```typescript
// ─── Recency/Frequency Thresholds (calibrated for BR fashion) ───────
export const RECENCY_THRESHOLDS = {
  recent: 120,    // 0-120 days
  distant: 270,   // 121-270 days
  // very_distant: 271+ days (implicit)
} as const;

export const LOYALTY_THRESHOLD = 3; // 3+ orders = loyal (was 4)

/** Classify a customer into a segment key based on days since last purchase and order count */
export function classifyCustomer(daysSinceLastPurchase: number, orderCount: number): { recency: RecencyLevel; frequency: FrequencyLevel; key: string } {
  const recency: RecencyLevel = daysSinceLastPurchase <= RECENCY_THRESHOLDS.recent
    ? 'recent'
    : daysSinceLastPurchase <= RECENCY_THRESHOLDS.distant
      ? 'distant'
      : 'very_distant';
  const frequency: FrequencyLevel = orderCount === 1
    ? 'new'
    : orderCount < LOYALTY_THRESHOLD
      ? 'recurring'
      : 'loyal';
  return { recency, frequency, key: `${recency}_${frequency}` };
}

// ─── Health Groups ──────────────────────────────────────────────────
export type HealthGroup = 'active' | 'attention' | 'risk';

export interface HealthGroupInfo {
  label: string;
  color: string;
  segments: string[];
}

export const HEALTH_GROUPS: Record<HealthGroup, HealthGroupInfo> = {
  active: {
    label: 'Ativos',
    color: '#86c7a0',
    segments: ['recent_new', 'recent_recurring', 'recent_loyal'],
  },
  attention: {
    label: 'Precisam de Atenção',
    color: '#e2b97e',
    segments: ['distant_new', 'distant_recurring', 'very_distant_new'],
  },
  risk: {
    label: 'Em Risco',
    color: '#d4897a',
    segments: ['distant_loyal', 'very_distant_recurring', 'very_distant_loyal'],
  },
};
```

- [ ] **Step 2: Atualizar cores e textos no SEGMENT_MAP**

Substituir o bloco `SEGMENT_MAP` inteiro (linhas 74-135) por:

```typescript
export const SEGMENT_MAP: Record<RecencyLevel, Record<FrequencyLevel, SegmentInfo>> = {
  recent: {
    new: {
      name: 'Novo Ativo',
      color: '#86c7a0',
      justification: 'Comprou pela 1a vez recentemente',
      suggestedAction: 'Criar cupom de boas-vindas',
    },
    recurring: {
      name: 'Recorrente',
      color: '#86c7a0',
      justification: 'Comprou 2-3 vezes e continua ativo',
      suggestedAction: 'Oferecer frete grátis',
    },
    loyal: {
      name: 'Fiel',
      color: '#86c7a0',
      justification: 'Compra frequentemente, seus melhores clientes',
      suggestedAction: 'Dar acesso VIP a lançamentos',
    },
  },
  distant: {
    new: {
      name: 'Sumiu',
      color: '#e2b97e',
      justification: 'Comprou 1 vez há 4-9 meses e não voltou',
      suggestedAction: 'Enviar cupom de 10%',
    },
    recurring: {
      name: 'Esfriando',
      color: '#e2b97e',
      justification: 'Era recorrente, não compra há 4-9 meses',
      suggestedAction: 'Enviar novidades + 15% off',
    },
    loyal: {
      name: 'Em Risco',
      color: '#d4897a',
      justification: 'Era fiel, não compra há 4-9 meses',
      suggestedAction: 'Resgatar com 15% off',
    },
  },
  very_distant: {
    new: {
      name: 'Perdido',
      color: '#e2b97e',
      justification: 'Comprou 1 vez há 9+ meses, difícil reativar',
      suggestedAction: 'Campanha de reativação',
    },
    recurring: {
      name: 'Dormente',
      color: '#d4897a',
      justification: 'Era recorrente, sumiu há 9+ meses',
      suggestedAction: 'Cupom agressivo de 20%',
    },
    loyal: {
      name: 'Precisa Resgatar',
      color: '#d4897a',
      justification: 'Era fiel, sumiu há 9+ meses. Ação urgente.',
      suggestedAction: 'Oferta exclusiva personalizada',
    },
  },
};
```

- [ ] **Step 3: Atualizar campaign presets diferenciados**

Substituir o bloco `SEGMENT_CAMPAIGN_PRESETS` (linhas 201-211) por:

```typescript
export const SEGMENT_CAMPAIGN_PRESETS: Record<string, Omit<CampaignPreset, 'sourceType' | 'sourceKey' | 'targetSegmentKeys'>> = {
  recent_new:             { codePrefixSuggestion: 'BEMVINDA',   discountType: 'percentage',    discountValue: 10, validityDays: 15 },
  recent_recurring:       { codePrefixSuggestion: 'FRETE',      discountType: 'free_shipping', discountValue: 0,  validityDays: 20 },
  recent_loyal:           { codePrefixSuggestion: 'VIP',        discountType: 'percentage',    discountValue: 10, validityDays: 30 },
  distant_new:            { codePrefixSuggestion: 'VOLTAAQUI',  discountType: 'percentage',    discountValue: 10, validityDays: 20 },
  distant_recurring:      { codePrefixSuggestion: 'SENTIMOS',   discountType: 'percentage',    discountValue: 15, validityDays: 30 },
  distant_loyal:          { codePrefixSuggestion: 'RESGATA',    discountType: 'percentage',    discountValue: 20, validityDays: 30 },
  very_distant_new:       { codePrefixSuggestion: 'VOLTA',      discountType: 'percentage',    discountValue: 15, validityDays: 30 },
  very_distant_recurring: { codePrefixSuggestion: 'VOLTAJA',    discountType: 'percentage',    discountValue: 20, validityDays: 45 },
  very_distant_loyal:     { codePrefixSuggestion: 'EXCLUSIVE',  discountType: 'percentage',    discountValue: 25, validityDays: 45 },
};
```

- [ ] **Step 4: Commit**

```bash
git add src/hooks/dashboard/constants.ts
git commit -m "refactor(dashboard): recalibrate segmentation thresholds for BR fashion

Update recency thresholds (120/270 days), loyal threshold (3+ orders),
add health groups, classifyCustomer helper, update colors and presets."
```

---

## Task 2: Atualizar Hook use-dashboard-customers

**Files:**
- Modify: `src/hooks/dashboard/use-dashboard-customers.ts`

- [ ] **Step 1: Atualizar imports**

Substituir o bloco de imports (linhas 3-11) por:

```typescript
import { useSellerId } from './use-seller-id';
import {
  type DashboardPeriod,
  type RecencyLevel,
  type FrequencyLevel,
  SUCCESS_STATUSES,
  SEGMENT_MAP,
  LOYALTY_THRESHOLD,
  HEALTH_GROUPS,
  classifyCustomer,
  getDateRange,
} from './constants';
```

- [ ] **Step 2: Atualizar interfaces**

Substituir as interfaces `CustomerSegment` e `DashboardCustomers` (linhas 13-32) por:

```typescript
export interface CustomerSegment {
  key: string;
  name: string;
  count: number;
  percentage: number;
  color: string;
  justification: string;
  suggestedAction: string;
}

export interface HealthGroupData {
  key: string;
  label: string;
  color: string;
  segments: CustomerSegment[];
  customerCount: number;
  revenue: number;
}

export interface DashboardCustomers {
  healthGroups: HealthGroupData[];
  segments: CustomerSegment[];
  totalCustomers: number;
  uniqueCustomersPeriod: number;
  repeatRate: number;
  churnRate: number;
  loyalRevenue: number;
  loyalRevenuePercentage: number;
  cartAbandonment: number;
}
```

- [ ] **Step 3: Usar classifyCustomer na classificação**

Substituir o bloco de classificação (linhas 96-102) por:

```typescript
      Object.values(customers).forEach((data) => {
        const daysSince = Math.floor((today.getTime() - data.lastPurchase.getTime()) / (1000 * 60 * 60 * 24));
        const { key } = classifyCustomer(daysSince, data.count);
        segmentCounts[key] = (segmentCounts[key] || 0) + 1;
      });
```

- [ ] **Step 4: Atualizar loyal revenue para usar LOYALTY_THRESHOLD**

Substituir linhas 138-141:

```typescript
      const loyalRevenue = Object.values(customers)
        .filter((c) => c.count >= LOYALTY_THRESHOLD)
        .reduce((sum, c) => sum + c.totalRevenue, 0);
```

- [ ] **Step 5: Substituir churn + return por health groups + churn corrigido**

Substituir tudo de `// Churn` até o final do `return` (linhas 151-167) por:

```typescript
      // Build health groups with revenue
      const customerEntries = Object.values(customers);
      const healthGroups: HealthGroupData[] = Object.entries(HEALTH_GROUPS).map(
        ([groupKey, groupInfo]) => {
          const groupSegments = segments.filter((s) => groupInfo.segments.includes(s.key));
          const groupCustomerCount = groupSegments.reduce((sum, s) => sum + s.count, 0);

          // Sum revenue of customers whose segment key is in this group
          let groupRevenue = 0;
          customerEntries.forEach((data) => {
            const daysSince = Math.floor((today.getTime() - data.lastPurchase.getTime()) / (1000 * 60 * 60 * 24));
            const { key } = classifyCustomer(daysSince, data.count);
            if (groupInfo.segments.includes(key)) {
              groupRevenue += data.totalRevenue;
            }
          });

          return {
            key: groupKey,
            label: groupInfo.label,
            color: groupInfo.color,
            segments: groupSegments,
            customerCount: groupCustomerCount,
            revenue: groupRevenue,
          };
        }
      );

      // Churn: % of customers NOT in active group
      const activeCount = healthGroups.find((g) => g.key === 'active')?.customerCount ?? 0;
      const churnRate = totalCustomers > 0
        ? ((totalCustomers - activeCount) / totalCustomers) * 100
        : 0;

      return {
        healthGroups,
        segments,
        totalCustomers,
        uniqueCustomersPeriod,
        repeatRate,
        churnRate,
        loyalRevenue,
        loyalRevenuePercentage,
        cartAbandonment,
      };
```

- [ ] **Step 6: Commit**

```bash
git add src/hooks/dashboard/use-dashboard-customers.ts
git commit -m "fix(dashboard): use new thresholds, fix churn, add health groups with revenue"
```

---

## Task 3: Corrigir Thresholds no Hook de Insights

**Files:**
- Modify: `src/hooks/dashboard/use-dashboard-insights.ts`

Este hook tem thresholds hardcoded (linhas 279-284) e `atRiskCount` incompleto (linhas 286-289) que precisam ser alinhados com os novos valores.

- [ ] **Step 1: Adicionar import do classifyCustomer e HEALTH_GROUPS**

Substituir a linha 4:

```typescript
import { SUCCESS_STATUSES, getDateRange, classifyCustomer, HEALTH_GROUPS } from './constants';
```

- [ ] **Step 2: Substituir classificação hardcoded**

Substituir linhas 278-289:

```typescript
    Object.values(customerMap).forEach((c) => {
      const daysSince = Math.floor((now - new Date(c.lastPurchase).getTime()) / (1000 * 60 * 60 * 24));
      const { key } = classifyCustomer(daysSince, c.count);
      segmentCounts[key] = (segmentCounts[key] || 0) + 1;
    });

    // atRiskCount: all customers in risk health group
    const riskSegments = HEALTH_GROUPS.risk.segments;
    const atRiskCount = riskSegments.reduce((sum, key) => sum + (segmentCounts[key] || 0), 0);
```

- [ ] **Step 3: Commit**

```bash
git add src/hooks/dashboard/use-dashboard-insights.ts
git commit -m "fix(dashboard): use classifyCustomer helper in insights hook

Align thresholds with constants and include all risk segments in atRiskCount."
```

---

## Task 4: Atualizar Demo Data

**Files:**
- Modify: `src/hooks/dashboard/use-demo-data.ts`

- [ ] **Step 1: Atualizar import**

Substituir linha 7:

```typescript
import type { DashboardCustomers, CustomerSegment, HealthGroupData } from './use-dashboard-customers';
```

- [ ] **Step 2: Substituir bloco de customers**

Substituir todo o bloco `// ── Customers` (linhas 373-443) por:

```typescript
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
    suggestedAction: 'Criar cupom de boas-vindas',
  },
  {
    key: 'recent_recurring',
    name: 'Recorrente',
    count: 8,
    percentage: (8 / totalCustomers) * 100,
    color: '#86c7a0',
    justification: 'Comprou 2-3 vezes e continua ativo',
    suggestedAction: 'Oferecer frete grátis',
  },
  {
    key: 'recent_loyal',
    name: 'Fiel',
    count: 5,
    percentage: (5 / totalCustomers) * 100,
    color: '#86c7a0',
    justification: 'Compra frequentemente, seus melhores clientes',
    suggestedAction: 'Dar acesso VIP a lançamentos',
  },
  {
    key: 'distant_new',
    name: 'Sumiu',
    count: 2,
    percentage: (2 / totalCustomers) * 100,
    color: '#e2b97e',
    justification: 'Comprou 1 vez há 4-9 meses e não voltou',
    suggestedAction: 'Enviar cupom de 10%',
  },
  {
    key: 'distant_recurring',
    name: 'Esfriando',
    count: 2,
    percentage: (2 / totalCustomers) * 100,
    color: '#e2b97e',
    justification: 'Era recorrente, não compra há 4-9 meses',
    suggestedAction: 'Enviar novidades + 15% off',
  },
  {
    key: 'distant_loyal',
    name: 'Em Risco',
    count: 1,
    percentage: (1 / totalCustomers) * 100,
    color: '#d4897a',
    justification: 'Era fiel, não compra há 4-9 meses',
    suggestedAction: 'Resgatar com 15% off',
  },
  {
    key: 'very_distant_new',
    name: 'Perdido',
    count: 1,
    percentage: (1 / totalCustomers) * 100,
    color: '#e2b97e',
    justification: 'Comprou 1 vez há 9+ meses, difícil reativar',
    suggestedAction: 'Campanha de reativação',
  },
  {
    key: 'very_distant_recurring',
    name: 'Dormente',
    count: 2,
    percentage: (2 / totalCustomers) * 100,
    color: '#d4897a',
    justification: 'Era recorrente, sumiu há 9+ meses',
    suggestedAction: 'Cupom agressivo de 20%',
  },
  {
    key: 'very_distant_loyal',
    name: 'Precisa Resgatar',
    count: 2,
    percentage: (2 / totalCustomers) * 100,
    color: '#d4897a',
    justification: 'Era fiel, sumiu há 9+ meses. Ação urgente.',
    suggestedAction: 'Oferta exclusiva personalizada',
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
```

**Nota:** totalCustomers mudou de 31 para 35 (12+8+5+2+2+1+1+2+2). churnRate agora é 28.6% (10/35) pois inclui todos os não-ativos.

- [ ] **Step 3: Commit**

```bash
git add src/hooks/dashboard/use-demo-data.ts
git commit -m "fix(dashboard): add all 9 segments and health groups to demo data"
```

---

## Task 5: Reescrever Componente CustomerSegmentation

**Files:**
- Modify: `src/components/dashboard/CustomerSegmentation.tsx`

O componente `Tooltip` já existe em `src/components/dashboard/Tooltip.tsx` e aceita `{ text, children }`. `FiInfo` vem de `react-icons/fi` que já é dependência do projeto.

- [ ] **Step 1: Substituir todo o conteúdo**

```tsx
import { FiInfo } from 'react-icons/fi';
import type { DashboardCustomers } from '@hooks/dashboard/use-dashboard-customers';
import { Tooltip } from './Tooltip';
import styles from './CustomerSegmentation.module.css';

interface CustomerSegmentationProps {
  data: DashboardCustomers;
  onCampaignAction?: (segmentKey: string) => void;
}

const MINI_KPI_TOOLTIPS = {
  uniqueCustomers: 'Quantos clientes diferentes compraram no período selecionado',
  recorrentes: 'Porcentagem de clientes que compraram 2 ou mais vezes desde o início',
  churn: 'Porcentagem de clientes que pararam de comprar. Quanto menor, melhor.',
  abandono: 'Porcentagem de clientes que adicionaram ao carrinho mas não finalizaram',
  receitaFieis: 'Quanto da receita total vem de clientes com 3+ compras',
};

function formatGroupRevenue(value: number): string {
  if (value >= 1000) {
    return `R$ ${(value / 1000).toFixed(1).replace('.', ',')}k`;
  }
  return `R$ ${value.toFixed(0)}`;
}

export function CustomerSegmentation({ data, onCampaignAction }: CustomerSegmentationProps) {
  const {
    healthGroups,
    totalCustomers,
    uniqueCustomersPeriod,
    repeatRate,
    churnRate,
    cartAbandonment,
    loyalRevenuePercentage,
  } = data;

  const activeCount = healthGroups.find((g) => g.key === 'active')?.customerCount ?? 0;
  const attentionCount = healthGroups.find((g) => g.key === 'attention')?.customerCount ?? 0;
  const riskCount = healthGroups.find((g) => g.key === 'risk')?.customerCount ?? 0;

  const activePct = totalCustomers > 0 ? Math.round((activeCount / totalCustomers) * 100) : 0;
  const attentionPct = totalCustomers > 0 ? Math.round((attentionCount / totalCustomers) * 100) : 0;
  const riskPct = totalCustomers > 0 ? Math.round((riskCount / totalCustomers) * 100) : 0;

  return (
    <div>
      {/* Health Bar */}
      <div className={styles.healthBar}>
        <div className={styles.healthBarHeader}>
          <span className={styles.healthBarTitle}>Saúde da Base</span>
          <span className={styles.healthBarTotal}>{totalCustomers} clientes</span>
        </div>
        <div className={styles.bar}>
          {activeCount > 0 && (
            <div className={styles.barActive} style={{ flex: activeCount }}>
              <span>{activeCount} ativos</span>
            </div>
          )}
          {attentionCount > 0 && (
            <div className={styles.barAttention} style={{ flex: attentionCount }}>
              <span>{attentionCount}</span>
            </div>
          )}
          {riskCount > 0 && (
            <div className={styles.barRisk} style={{ flex: riskCount }}>
              <span>{riskCount}</span>
            </div>
          )}
        </div>
        <div className={styles.healthLegend}>
          <span><span className={styles.legendDot} style={{ background: '#86c7a0' }} />Ativos {activePct}%</span>
          <span><span className={styles.legendDot} style={{ background: '#e2b97e' }} />Atenção {attentionPct}%</span>
          <span><span className={styles.legendDot} style={{ background: '#d4897a' }} />Risco {riskPct}%</span>
        </div>
      </div>

      {/* Health Groups */}
      {healthGroups.map((group, groupIndex) => {
        if (group.segments.length === 0) return null;
        return (
          <div key={group.key}>
            {groupIndex > 0 && <div className={styles.divider} />}
            <div className={styles.group}>
              <div className={styles.groupHeader}>
                <div className={styles.groupAccent} style={{ background: group.color }} />
                <span className={styles.groupLabel}>{group.label}</span>
                <span className={styles.groupMeta}>
                  {group.customerCount} clientes · {formatGroupRevenue(group.revenue)}
                </span>
              </div>
              <div className={styles.segmentGrid}>
                {group.segments.map((seg) => (
                  <div key={seg.key} className={styles.segmentCard}>
                    <div className={styles.segmentHeader}>
                      <span className={styles.segmentName}>{seg.name}</span>
                      <span className={styles.segmentCount}>{seg.count}</span>
                    </div>
                    <p className={styles.segmentDesc}>{seg.justification}</p>
                    {onCampaignAction ? (
                      <button
                        className={styles.segmentCta}
                        onClick={() => onCampaignAction(seg.key)}
                        type="button"
                      >
                        {seg.suggestedAction} →
                      </button>
                    ) : (
                      <span className={styles.segmentCtaText}>{seg.suggestedAction} →</span>
                    )}
                  </div>
                ))}
              </div>
            </div>
          </div>
        );
      })}

      {/* Mini KPIs */}
      <div className={styles.miniKpis}>
        <div className={styles.miniKpi}>
          <div className={styles.miniKpiLabelRow}>
            <span className={styles.miniKpiLabel}>Clientes Únicos</span>
            <Tooltip text={MINI_KPI_TOOLTIPS.uniqueCustomers}>
              <FiInfo size={12} className={styles.infoIcon} />
            </Tooltip>
          </div>
          <span className={styles.miniKpiValue}>{uniqueCustomersPeriod}</span>
          <span className={styles.miniKpiSub}>no período</span>
        </div>
        <div className={styles.miniKpi}>
          <div className={styles.miniKpiLabelRow}>
            <span className={styles.miniKpiLabel}>Recorrentes</span>
            <Tooltip text={MINI_KPI_TOOLTIPS.recorrentes}>
              <FiInfo size={12} className={styles.infoIcon} />
            </Tooltip>
          </div>
          <span className={styles.miniKpiValue}>{repeatRate.toFixed(1).replace('.', ',')}%</span>
          <span className={styles.miniKpiSub}>2+ pedidos all-time</span>
        </div>
        <div className={styles.miniKpi}>
          <div className={styles.miniKpiLabelRow}>
            <span className={styles.miniKpiLabel}>Churn</span>
            <Tooltip text={MINI_KPI_TOOLTIPS.churn}>
              <FiInfo size={12} className={styles.infoIcon} />
            </Tooltip>
          </div>
          <span className={styles.miniKpiValue}>{churnRate.toFixed(1).replace('.', ',')}%</span>
          <span className={styles.miniKpiSub}>em risco ou dormentes</span>
        </div>
        <div className={styles.miniKpi}>
          <div className={styles.miniKpiLabelRow}>
            <span className={styles.miniKpiLabel}>Abandono</span>
            <Tooltip text={MINI_KPI_TOOLTIPS.abandono}>
              <FiInfo size={12} className={styles.infoIcon} />
            </Tooltip>
          </div>
          <span className={styles.miniKpiValue}>{cartAbandonment.toFixed(0)}%</span>
          <span className={styles.miniKpiSub}>carrinho não finalizado</span>
        </div>
        <div className={styles.miniKpi}>
          <div className={styles.miniKpiLabelRow}>
            <span className={styles.miniKpiLabel}>Receita de Fiéis</span>
            <Tooltip text={MINI_KPI_TOOLTIPS.receitaFieis}>
              <FiInfo size={12} className={styles.infoIcon} />
            </Tooltip>
          </div>
          <span className={styles.miniKpiValue}>{loyalRevenuePercentage.toFixed(1).replace('.', ',')}%</span>
          <span className={styles.miniKpiSub}>da receita total</span>
        </div>
      </div>
    </div>
  );
}
```

- [ ] **Step 2: Commit**

```bash
git add src/components/dashboard/CustomerSegmentation.tsx
git commit -m "feat(dashboard): redesign customer segmentation with health bar and grouped cards"
```

---

## Task 6: Reescrever CSS

**Files:**
- Modify: `src/components/dashboard/CustomerSegmentation.module.css`

- [ ] **Step 1: Substituir todo o conteúdo**

```css
/* Health Bar */
.healthBar {
  background: #fff;
  border: 1px solid #e5e7eb;
  border-radius: 12px;
  padding: 18px 20px;
  margin-bottom: 24px;
}

.healthBarHeader {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  margin-bottom: 10px;
}

.healthBarTitle {
  font-size: 13px;
  font-weight: 600;
  color: #171717;
}

.healthBarTotal {
  font-size: 12px;
  color: #a3a3a3;
}

.bar {
  display: flex;
  height: 28px;
  border-radius: 6px;
  overflow: hidden;
  gap: 2px;
}

.bar > div {
  display: flex;
  align-items: center;
  justify-content: center;
}

.bar > div > span {
  color: #fff;
  font-size: 11px;
  font-weight: 600;
}

.barActive {
  background: #86c7a0;
  border-radius: 6px 0 0 6px;
}

.barAttention {
  background: #e2b97e;
}

.barRisk {
  background: #d4897a;
  border-radius: 0 6px 6px 0;
}

.bar > div:first-child:last-child {
  border-radius: 6px;
}

.healthLegend {
  display: flex;
  gap: 20px;
  margin-top: 8px;
}

.healthLegend > span {
  font-size: 10px;
  color: #a3a3a3;
  display: flex;
  align-items: center;
  gap: 4px;
}

.legendDot {
  display: inline-block;
  width: 6px;
  height: 6px;
  border-radius: 50%;
}

/* Divider */
.divider {
  height: 1px;
  background: #e5e7eb;
  margin: 16px 0;
}

/* Groups */
.group {
  margin-bottom: 8px;
}

.groupHeader {
  display: flex;
  align-items: center;
  gap: 10px;
  margin-bottom: 10px;
}

.groupAccent {
  width: 3px;
  height: 16px;
  border-radius: 2px;
  flex-shrink: 0;
}

.groupLabel {
  font-size: 12px;
  font-weight: 600;
  color: #404040;
}

.groupMeta {
  font-size: 11px;
  color: #a3a3a3;
}

/* Segment Grid */
.segmentGrid {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 8px;
}

.segmentCard {
  background: #fff;
  border: 1px solid #e5e7eb;
  border-radius: 10px;
  padding: 14px;
  display: flex;
  flex-direction: column;
  transition: box-shadow 0.2s;
}

.segmentCard:hover {
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.04);
}

.segmentHeader {
  display: flex;
  justify-content: space-between;
  align-items: baseline;
  margin-bottom: 4px;
}

.segmentName {
  font-size: 12px;
  font-weight: 600;
  color: #404040;
}

.segmentCount {
  font-size: 18px;
  font-weight: 700;
  color: #171717;
}

.segmentDesc {
  font-size: 11px;
  color: #a3a3a3;
  margin: 0 0 10px;
  line-height: 1.5;
  flex: 1;
}

.segmentCta {
  font-size: 11px;
  font-weight: 600;
  color: #C28358;
  background: none;
  border: none;
  padding: 0;
  text-align: left;
  cursor: pointer;
  transition: color 0.15s;
}

.segmentCta:hover {
  color: #e6a57e;
}

.segmentCtaText {
  font-size: 11px;
  font-weight: 600;
  color: #C28358;
}

/* Mini KPIs */
.miniKpis {
  display: grid;
  grid-template-columns: repeat(5, 1fr);
  gap: 10px;
  margin-top: 24px;
}

.miniKpi {
  background: #fff;
  border: 1px solid #e5e7eb;
  border-radius: 10px;
  padding: 14px;
}

.miniKpiLabelRow {
  display: flex;
  align-items: center;
  gap: 4px;
}

.miniKpiLabel {
  font-size: 10px;
  color: #a3a3a3;
  font-weight: 500;
  text-transform: uppercase;
  letter-spacing: 0.5px;
}

.infoIcon {
  color: #d4d4d4;
  cursor: help;
  flex-shrink: 0;
}

.miniKpiValue {
  font-size: 20px;
  font-weight: 700;
  color: #171717;
  display: block;
  margin: 4px 0;
}

.miniKpiSub {
  font-size: 10px;
  color: #b0b0b0;
  display: block;
}

/* Responsive */
@media (max-width: 1024px) {
  .segmentGrid {
    grid-template-columns: repeat(2, 1fr);
  }

  .miniKpis {
    grid-template-columns: repeat(3, 1fr);
  }
}

@media (max-width: 768px) {
  .segmentGrid {
    grid-template-columns: 1fr;
  }

  .miniKpis {
    grid-template-columns: repeat(2, 1fr);
  }
}

@media (max-width: 480px) {
  .segmentCount {
    font-size: 16px;
  }

  .miniKpiValue {
    font-size: 16px;
  }

  .miniKpi {
    padding: 12px;
  }

  .healthBar {
    padding: 14px 16px;
  }

  .bar {
    height: 24px;
  }
}
```

- [ ] **Step 2: Commit**

```bash
git add src/components/dashboard/CustomerSegmentation.module.css
git commit -m "style(dashboard): clean segmentation layout with health bar and responsive grid"
```

---

## Task 7: Build, Lint e Verificação Visual

**Files:** Nenhum novo — validação

- [ ] **Step 1: Verificar TypeScript compila**

```bash
npx tsc --noEmit
```

Expected: sem erros. Se houver erros de tipo, corrigir antes de prosseguir.

Possíveis erros a observar:
- `HealthGroupData` não exportada corretamente → verificar export em `use-dashboard-customers.ts`
- `healthGroups` não existe em `DashboardCustomers` → verificar que a interface foi atualizada
- Recharts imports órfãos no componente → verificar que foram removidos

- [ ] **Step 2: Verificar lint**

```bash
npm run lint
```

Expected: sem erros novos.

- [ ] **Step 3: Build completo**

```bash
npm run build
```

Expected: build SUCCESS.

- [ ] **Step 4: Verificar demo mode no navegador**

Rodar `npm run dev` e abrir `http://localhost:8080/vendedor/analytics-pro?demo`.

Verificar:
- [ ] Barra de saúde mostra 3 cores proporcionais (25/5/5)
- [ ] 3 grupos com dividers entre eles
- [ ] Todos os 9 segmentos visíveis
- [ ] CTAs clicáveis (abrem modal de campanha)
- [ ] Mini KPIs mostram tooltips ao hover do ícone (?)
- [ ] Responsivo: redimensionar para tablet (2 cols) e mobile (1 col)
- [ ] Header de cada grupo mostra receita ("R$ 18,2k")

- [ ] **Step 5: Commit final se houve ajustes**

```bash
git add -A
git commit -m "chore(dashboard): fix build/lint issues from segmentation redesign"
```
