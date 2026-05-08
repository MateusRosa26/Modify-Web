import React from 'react';
import s from './ChannelBadge.module.css';

const KNOWN: Record<string, string> = {
  Direct: 'direct',
  Organic: 'organic',
  Social: 'social',
  Paid: 'paid',
  Referral: 'referral',
  Email: 'email',
};

interface Props {
  channel: string | null | undefined;
  source?: string | null;
}

export const ChannelBadge: React.FC<Props> = ({ channel, source }) => {
  const label = channel && KNOWN[channel] ? channel : 'Direct';
  const cls = KNOWN[label] ?? 'direct';
  return (
    <span className={`${s.badge} ${s[cls]}`} role="status" title={source ?? label}>
      <span className={s.dot} aria-hidden />
      <span className={s.label}>{label}</span>
      {source && <span className={s.source}>{source}</span>}
    </span>
  );
};
