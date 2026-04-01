import { useMemo } from 'react';
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  Tooltip,
} from 'recharts';
import type { TimeSeriesPoint } from '@hooks/dashboard/constants';
import styles from './DashboardChart.module.css';

interface ChartTooltipProps {
  active?: boolean;
  payload?: Array<{ value?: number }>;
  label?: string;
  formatValue: (v: number) => string;
  compareEnabled: boolean;
}

const TABS = [
  { key: 'revenue', label: 'Receita' },
  { key: 'sales', label: 'Vendas' },
  { key: 'visits', label: 'Visitas' },
  { key: 'product_views', label: 'Visualizações' },
  { key: 'cart_adds', label: 'Carrinho' },
  { key: 'conversion', label: 'Conversão' },
] as const;

interface DashboardChartProps {
  currentSeries: TimeSeriesPoint[];
  previousSeries?: TimeSeriesPoint[];
  activeTab: string;
  onTabChange: (tab: string) => void;
  compareEnabled: boolean;
  onCompareToggle: () => void;
  isLoading?: boolean;
  formatValue: (value: number) => string;
}

function CustomTooltip(props: ChartTooltipProps) {
  const { active, payload, label, formatValue, compareEnabled } = props;
  if (!active || !payload?.length) return null;

  const formatDate = (dateStr: string) => {
    const d = new Date(dateStr + 'T00:00:00');
    return d.toLocaleDateString('pt-BR', { day: '2-digit', month: 'short' });
  };

  return (
    <div className={styles.tooltip}>
      <div className={styles.tooltipDate}>{formatDate(label as string)}</div>
      <div className={styles.tooltipValue}>{formatValue(payload[0].value as number)}</div>
      {compareEnabled && payload[1] != null && (
        <div className={styles.tooltipPrev}>
          Período anterior: {formatValue(payload[1].value as number)}
        </div>
      )}
    </div>
  );
}

export function DashboardChart({
  currentSeries,
  previousSeries = [],
  activeTab,
  onTabChange,
  compareEnabled,
  onCompareToggle,
  isLoading,
  formatValue,
}: DashboardChartProps) {
  const chartData = useMemo(() => {
    if (!currentSeries.length) return [];

    return currentSeries.map((point, i) => ({
      date: point.date,
      value: point.value,
      previousValue: previousSeries[i]?.value ?? null,
    }));
  }, [currentSeries, previousSeries]);

  const formatXAxis = (dateStr: string) => {
    const d = new Date(dateStr + 'T00:00:00');
    return d.toLocaleDateString('pt-BR', { day: '2-digit', month: 'short' });
  };

  if (isLoading) {
    return (
      <div className={styles.card}>
        <div className={styles.skeleton} style={{ height: 280 }} />
      </div>
    );
  }

  return (
    <div className={styles.card}>
      <div className={styles.tabs}>
        {TABS.map((tab) => (
          <button
            key={tab.key}
            className={`${styles.tab} ${activeTab === tab.key ? styles.tabActive : ''}`}
            onClick={() => onTabChange(tab.key)}
            type="button"
            aria-pressed={activeTab === tab.key}
          >
            {tab.label}
          </button>
        ))}
      </div>

      <div className={styles.chartArea}>
        <ResponsiveContainer width="100%" height={220}>
          <AreaChart data={chartData} accessibilityLayer>
            <defs>
              <linearGradient id="peachGrad" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#E6A57E" stopOpacity={0.2} />
                <stop offset="100%" stopColor="#E6A57E" stopOpacity={0.02} />
              </linearGradient>
            </defs>
            <XAxis
              dataKey="date"
              tickFormatter={formatXAxis}
              tick={{ fontSize: 11, fill: '#a3a3a3' }}
              axisLine={{ stroke: '#e5e7eb' }}
              tickLine={false}
            />
            <YAxis
              tick={{ fontSize: 11, fill: '#a3a3a3' }}
              width={60}
              axisLine={false}
              tickLine={false}
              tickFormatter={(v) => {
                const n = Number(v);
                if (activeTab === 'revenue') {
                  if (n >= 1000) return `R$ ${(n / 1000).toFixed(0)}k`;
                  return `R$ ${n}`;
                }
                if (activeTab === 'conversion') return `${n.toFixed(1)}%`;
                if (n >= 1000) return `${(n / 1000).toFixed(0)}k`;
                return String(n);
              }}
            />
            <Tooltip
              content={
                <CustomTooltip
                  formatValue={formatValue}
                  compareEnabled={compareEnabled}
                />
              }
            />
            <Area
              type="monotone"
              dataKey="value"
              stroke="#E6A57E"
              strokeWidth={2.5}
              fill="url(#peachGrad)"
              dot={false}
              activeDot={{ r: 4, fill: '#E6A57E', strokeWidth: 0 }}
            />
            {compareEnabled && (
              <Area
                type="monotone"
                dataKey="previousValue"
                stroke="#7FBFE6"
                strokeWidth={1.5}
                strokeDasharray="5 5"
                fill="none"
                dot={false}
                activeDot={{ r: 3, fill: '#7FBFE6', strokeWidth: 0 }}
                connectNulls={false}
              />
            )}
          </AreaChart>
        </ResponsiveContainer>
      </div>

      <label className={styles.compareToggle}>
        <input
          type="checkbox"
          checked={compareEnabled}
          onChange={onCompareToggle}
          className={styles.checkbox}
        />
        Comparar com período anterior
      </label>
    </div>
  );
}
