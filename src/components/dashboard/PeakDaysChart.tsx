import type { PeakDay } from '@hooks/dashboard/use-dashboard-behavior';
import styles from './PeakDaysChart.module.css';

interface PeakDaysChartProps {
  peakDays: PeakDay[];
}

function interpolateColor(ratio: number): string {
  // From warm white #fefaf7 to strong peach #c28358
  const r1 = 0xfe, g1 = 0xfa, b1 = 0xf7;
  const r2 = 0xc2, g2 = 0x83, b2 = 0x58;
  const r = Math.round(r1 + (r2 - r1) * ratio);
  const g = Math.round(g1 + (g2 - g1) * ratio);
  const b = Math.round(b1 + (b2 - b1) * ratio);
  return `rgb(${r}, ${g}, ${b})`;
}

export function PeakDaysChart({ peakDays }: PeakDaysChartProps) {
  const maxCount = Math.max(...peakDays.map((d) => d.count), 1);
  const avgCount = peakDays.reduce((sum, d) => sum + d.count, 0) / (peakDays.length || 1);
  const peakCount = peakDays.filter((d) => d.count === maxCount).length;

  return (
    <div className={styles.grid}>
      {peakDays.map((day) => {
        const ratio = day.count / maxCount;
        const isMax = day.count === maxCount && maxCount > 0 && peakCount === 1;
        const diffPct = avgCount > 0 ? ((day.count - avgCount) / avgCount) * 100 : 0;
        const sign = diffPct >= 0 ? '+' : '';

        return (
          <div
            key={day.day}
            className={styles.day}
            tabIndex={0}
            role="group"
            aria-label={`${day.day}: ${day.count.toLocaleString('pt-BR')} visitas (${sign}${diffPct.toFixed(0)}% da média)`}
            style={{
              backgroundColor: interpolateColor(ratio),
              boxShadow: isMax ? '0 2px 8px rgba(194, 131, 88, 0.3)' : undefined,
            }}
          >
            {isMax && <span className={styles.peakBadge}>Pico</span>}
            <span className={styles.tooltip}>
              {day.day}: {day.count.toLocaleString('pt-BR')} visitas ({sign}{diffPct.toFixed(0)}% da média)
            </span>
            <span className={styles.dayLabel} style={{ color: isMax ? '#fff' : '#525252' }}>
              {day.day}
            </span>
            <span className={styles.dayValue} style={{ color: isMax ? '#fff' : '#171717' }}>
              {day.count.toLocaleString('pt-BR')}
            </span>
          </div>
        );
      })}
    </div>
  );
}
