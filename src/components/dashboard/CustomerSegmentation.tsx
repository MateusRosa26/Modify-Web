import {
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
  Tooltip,
} from 'recharts';
import type { DashboardCustomers } from '@hooks/dashboard/use-dashboard-customers';
import styles from './CustomerSegmentation.module.css';

interface CustomerSegmentationProps {
  data: DashboardCustomers;
  onCampaignAction?: (segmentKey: string) => void;
}

export function CustomerSegmentation({ data, onCampaignAction }: CustomerSegmentationProps) {
  const { segments, uniqueCustomersPeriod, repeatRate, churnRate, cartAbandonment, loyalRevenuePercentage } = data;

  return (
    <div>
      {/* Segment Cards Grid */}
      <div className={styles.segmentGrid}>
        {segments.map((seg) => (
          <div
            key={seg.key}
            className={styles.segmentCard}
            style={{ borderLeftColor: seg.color }}
            role="article"
          >
            <div className={styles.segmentHeader}>
              <span className={styles.segmentName}>{seg.name}</span>
              <span className={styles.segmentCount}>{seg.count}</span>
            </div>
            <div className={styles.segmentPct}>
              {seg.percentage.toFixed(1).replace('.', ',')}% dos clientes
            </div>
            <p className={styles.segmentJustification}>{seg.justification}</p>
            {onCampaignAction ? (
              <button
                className={styles.segmentActionBtn}
                onClick={() => onCampaignAction(seg.key)}
                type="button"
              >
                {seg.suggestedAction} →
              </button>
            ) : (
              <span className={styles.segmentAction}>{seg.suggestedAction} →</span>
            )}
          </div>
        ))}
      </div>

      {/* Bottom row: Mini KPIs + Pie Chart */}
      <div className={styles.bottomRow}>
        {/* Mini KPIs */}
        <div className={styles.miniKpis}>
          <div className={styles.miniKpi}>
            <span className={styles.miniKpiLabel}>Clientes Únicos</span>
            <span className={styles.miniKpiValue}>{uniqueCustomersPeriod}</span>
            <span className={styles.miniKpiSub}>no período</span>
          </div>
          <div className={styles.miniKpi}>
            <span className={styles.miniKpiLabel}>Recorrentes</span>
            <span className={styles.miniKpiValue}>{repeatRate.toFixed(1).replace('.', ',')}%</span>
            <span className={styles.miniKpiSub}>2+ pedidos all-time</span>
          </div>
          <div className={styles.miniKpi}>
            <span className={styles.miniKpiLabel}>Churn</span>
            <span className={styles.miniKpiValue}>{churnRate.toFixed(1).replace('.', ',')}%</span>
            <span className={styles.miniKpiSub}>em risco ou dormentes</span>
          </div>
          <div className={styles.miniKpi}>
            <span className={styles.miniKpiLabel}>Abandono</span>
            <span className={styles.miniKpiValue}>{cartAbandonment.toFixed(0)}%</span>
            <span className={styles.miniKpiSub}>carrinho não finalizado</span>
          </div>
          <div className={styles.miniKpi}>
            <span className={styles.miniKpiLabel}>Receita de Fiéis</span>
            <span className={styles.miniKpiValue}>{loyalRevenuePercentage.toFixed(1).replace('.', ',')}%</span>
            <span className={styles.miniKpiSub}>da receita total</span>
          </div>
        </div>

        {/* Pie Chart */}
        {segments.length > 0 && (
          <div className={styles.pieCard}>
            <h3 className={styles.pieTitle}>Saúde da Base</h3>
            <div className={styles.pieLayout}>
              <div className={styles.donutWrapper}>
                <ResponsiveContainer width={130} height={130}>
                  <PieChart>
                    <Pie
                      data={segments}
                      cx="50%"
                      cy="50%"
                      innerRadius={35}
                      outerRadius={60}
                      paddingAngle={2}
                      dataKey="count"
                      nameKey="name"
                    >
                      {segments.map((seg) => (
                        <Cell key={seg.key} fill={seg.color} />
                      ))}
                    </Pie>
                    <Tooltip formatter={(v) => `${v} clientes`} />
                  </PieChart>
                </ResponsiveContainer>
                <div className={styles.donutCenter}>
                  <span className={styles.donutNumber}>{segments.length}</span>
                  <span className={styles.donutLabel}>segmentos</span>
                </div>
              </div>
              <div className={styles.legend}>
                {segments.map((seg) => (
                  <div key={seg.key} className={styles.legendItem}>
                    <span className={styles.legendDot} style={{ backgroundColor: seg.color }} />
                    <span>{seg.name} — {seg.count}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
