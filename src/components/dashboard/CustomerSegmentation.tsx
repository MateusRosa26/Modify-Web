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
