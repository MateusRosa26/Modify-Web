import type { PeakDay } from '@hooks/dashboard/use-dashboard-behavior';
import styles from './PeakDaysChart.module.css';

interface PeakDaysChartProps {
  peakDays: PeakDay[];
}

function interpolateColor(ratio: number): string {
  // From #f3f4f6 (low) to #e6a57e (high)
  const r1 = 0xf3, g1 = 0xf4, b1 = 0xf6;
  const r2 = 0xe6, g2 = 0xa5, b2 = 0x7e;
  const r = Math.round(r1 + (r2 - r1) * ratio);
  const g = Math.round(g1 + (g2 - g1) * ratio);
  const b = Math.round(b1 + (b2 - b1) * ratio);
  return `rgb(${r}, ${g}, ${b})`;
}

export function PeakDaysChart({ peakDays }: PeakDaysChartProps) {
  const maxCount = Math.max(...peakDays.map((d) => d.count), 1);

  return (
    <div className={styles.grid}>
      {peakDays.map((day) => {
        const ratio = day.count / maxCount;
        const isMax = day.count === maxCount && maxCount > 0;
        return (
          <div
            key={day.day}
            className={styles.day}
            style={{ backgroundColor: interpolateColor(ratio) }}
            title={`${day.day}: ${day.count.toLocaleString('pt-BR')} visitas`}
          >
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
