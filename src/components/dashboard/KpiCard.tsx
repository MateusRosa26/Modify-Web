import { ResponsiveContainer, AreaChart, Area } from 'recharts';
import { Tooltip } from './Tooltip';
import styles from './KpiCard.module.css';

interface KpiCardProps {
  icon: React.ReactNode;
  label: string;
  value: string;
  trend?: { value: number; label?: string };
  sparklineData?: { date: string; value: number }[];
  sparklineColor?: string;
  tooltip?: string;
}

export function KpiCard({ icon, label, value, trend, sparklineData, sparklineColor = '#e6a57e', tooltip }: KpiCardProps) {
  const trendClass = trend ? (trend.value >= 0 ? styles.up : styles.down) : '';
  const trendArrow = trend ? (trend.value >= 0 ? '▲' : '▼') : '';
  const gradientId = `sparkline-${label.replace(/\s+/g, '-').toLowerCase()}`;

  return (
    <div className={styles.card}>
      <div className={styles.labelRow}>
        <span className={styles.label}>
          <span className={styles.icon}>{icon}</span>
          {label}
        </span>
        {tooltip && (
          <Tooltip text={tooltip}>
            <span className={styles.infoTip}>?</span>
          </Tooltip>
        )}
      </div>
      <div className={styles.value}>{value}</div>
      {trend && (
        <div className={`${styles.trend} ${trendClass}`}>
          <span>{trendArrow}</span>
          <span>{trend.value > 0 ? '+' : ''}{trend.value.toFixed(1).replace('.', ',')}%</span>
          {trend.label && <span className={styles.trendLabel}>{trend.label}</span>}
        </div>
      )}
      {sparklineData && sparklineData.length > 1 && (
        <div className={styles.sparkline}>
          <ResponsiveContainer width="100%" height={32}>
            <AreaChart data={sparklineData}>
              <defs>
                <linearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor={sparklineColor} stopOpacity={0.18} />
                  <stop offset="100%" stopColor={sparklineColor} stopOpacity={0} />
                </linearGradient>
              </defs>
              <Area
                type="monotone"
                dataKey="value"
                stroke={sparklineColor}
                strokeWidth={1.8}
                fill={`url(#${gradientId})`}
                dot={false}
                activeDot={false}
                isAnimationActive={false}
              />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      )}
    </div>
  );
}
