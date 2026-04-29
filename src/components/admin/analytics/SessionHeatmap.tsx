import React from 'react';
import s from './SessionHeatmap.module.css';

export interface HeatmapBucket {
  /** 0..6 — Sunday..Saturday in JS Date convention. */
  dow: number;
  /** 0..23 — UTC or local hour, depending on aggregation source. */
  hour: number;
  count: number;
}

interface SessionHeatmapProps {
  buckets: HeatmapBucket[];
  loading?: boolean;
}

const DOWS = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'];

/**
 * 7×24 grid showing session volume per (day-of-week, hour) bucket.
 * Each cell is colored on a peach-tinted scale relative to the global max
 * across the supplied buckets.
 */
export const SessionHeatmap: React.FC<SessionHeatmapProps> = ({ buckets, loading }) => {
  if (loading) return <div className={s['an-hm__empty']}>Carregando heatmap...</div>;
  if (buckets.length === 0) return <div className={s['an-hm__empty']}>Sem sessões no período.</div>;

  // Index by dow*24 + hour for O(1) lookup.
  const grid = new Array<number>(7 * 24).fill(0);
  let max = 0;
  for (const b of buckets) {
    if (b.dow < 0 || b.dow > 6 || b.hour < 0 || b.hour > 23) continue;
    grid[b.dow * 24 + b.hour] += b.count;
    if (grid[b.dow * 24 + b.hour] > max) max = grid[b.dow * 24 + b.hour];
  }

  const cellOpacity = (count: number): number => {
    if (max === 0 || count === 0) return 0;
    // Square-root scale so small values still show through.
    return Math.min(1, Math.sqrt(count / max));
  };

  return (
    <div className={s['an-hm']}>
      <div className={s['an-hm__hours']}>
        <div /> {/* corner */}
        {Array.from({ length: 24 }, (_, h) => (
          <div key={h} className={s['an-hm__hour']}>
            {h % 3 === 0 ? `${h}h` : ''}
          </div>
        ))}
      </div>
      {DOWS.map((dowLabel, dow) => (
        <div key={dow} className={s['an-hm__row']}>
          <div className={s['an-hm__dow']}>{dowLabel}</div>
          {Array.from({ length: 24 }, (_, hour) => {
            const count = grid[dow * 24 + hour];
            const opacity = cellOpacity(count);
            return (
              <div
                key={hour}
                className={s['an-hm__cell']}
                style={{ background: `rgba(230, 165, 126, ${opacity})` }}
                title={`${dowLabel} ${hour}h: ${count} sessão(ões)`}
              />
            );
          })}
        </div>
      ))}
    </div>
  );
};
