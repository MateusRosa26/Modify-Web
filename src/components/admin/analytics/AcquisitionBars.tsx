import React, { useState } from 'react';
import type { AcquisitionChannelRow } from '@hooks/admin/analytics';
import { ChannelBadge } from './ChannelBadge';
import s from './AcquisitionBars.module.css';

interface Props {
  data: AcquisitionChannelRow[];
}

export const AcquisitionBars: React.FC<Props> = ({ data }) => {
  const [expanded, setExpanded] = useState<string | null>(null);

  if (!data || data.length === 0) {
    return <p className={s.empty}>Sem dados de aquisição no período.</p>;
  }

  const total = data.reduce((acc, r) => acc + r.count, 0);

  return (
    <ul className={s.list}>
      {data.map(row => {
        const pct = total > 0 ? (100 * row.count) / total : 0;
        const open = expanded === row.channel;
        const cssVar = `var(--channel-${row.channel.toLowerCase()})`;
        return (
          <li key={row.channel} className={s.item}>
            <button
              type="button"
              className={s.bar}
              onClick={() => setExpanded(open ? null : row.channel)}
              aria-expanded={open}
              aria-label={row.channel}
            >
              <ChannelBadge channel={row.channel} />
              <span className={s.track} aria-hidden>
                <span className={s.fill} style={{ width: `${pct}%`, background: cssVar }} />
              </span>
              <span className={s.count}>
                <strong>{row.count.toLocaleString('pt-BR')}</strong>{' '}
                <span className={s.pct}>({pct.toLocaleString('pt-BR', { minimumFractionDigits: 1, maximumFractionDigits: 1 })}%)</span>
              </span>
            </button>
            {open && row.sources.length > 0 && (
              <ul className={s.sources}>
                {row.sources.map(src => (
                  <li key={src.source} className={s.source}>
                    <span aria-hidden>↳</span>
                    <span className={s.sourceName}>{src.source}</span>
                    <strong>{src.count.toLocaleString('pt-BR')}</strong>
                  </li>
                ))}
              </ul>
            )}
          </li>
        );
      })}
    </ul>
  );
};
