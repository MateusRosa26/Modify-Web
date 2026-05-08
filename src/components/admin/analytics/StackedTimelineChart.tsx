import React from 'react';
import { AreaChart, Area, XAxis, YAxis, Tooltip, ResponsiveContainer, Legend } from 'recharts';
import type { TimelinePoint, ChannelGroup } from '@hooks/admin/analytics/types';
import s from './StackedTimelineChart.module.css';

const CHANNELS: ChannelGroup[] = ['Direct', 'Organic', 'Social', 'Paid', 'Referral', 'Email'];

const COLORS: Record<ChannelGroup, string> = {
  Direct:   '#6b7280',
  Organic:  '#2563eb',
  Social:   '#9333ea',
  Paid:     '#16a34a',
  Referral: '#d97706',
  Email:    '#0d9488',
};

interface Props {
  data: TimelinePoint[];
  height?: number;
}

export const StackedTimelineChart: React.FC<Props> = ({ data, height = 260 }) => {
  if (!data || data.length === 0) {
    return <div className={s.empty}>Sem dados no período.</div>;
  }
  const flat = data.map(d => ({
    date: d.date,
    ...CHANNELS.reduce<Record<string, number>>((acc, c) => ({ ...acc, [c]: d.byChannel[c] ?? 0 }), {}),
  }));
  return (
    <ResponsiveContainer width="100%" height={height}>
      <AreaChart data={flat} margin={{ top: 8, right: 12, left: 0, bottom: 4 }}>
        <XAxis dataKey="date" tick={{ fontSize: 11 }} />
        <YAxis tick={{ fontSize: 11 }} />
        <Tooltip
          formatter={(v) => {
            const n = typeof v === 'number' ? v : Number(v);
            return Number.isFinite(n) ? n.toLocaleString('pt-BR') : String(v);
          }}
        />
        <Legend wrapperStyle={{ fontSize: 12 }} />
        {CHANNELS.map(c => (
          <Area key={c} type="monotone" dataKey={c} stackId="1" stroke={COLORS[c]} fill={COLORS[c]} fillOpacity={0.85} />
        ))}
      </AreaChart>
    </ResponsiveContainer>
  );
};
