import React from 'react';
import { ResponsiveContainer, PieChart, Pie, Cell, Tooltip } from 'recharts';
import s from './SourceDonut.module.css';

export interface SourceSlice {
  source: string;
  sessions: number;
}

interface SourceDonutProps {
  data: SourceSlice[];
  /** Show top N + "Outros" rollup. Default 5. */
  topN?: number;
  height?: number;
}

const COLORS = ['#e6a57e', '#c87a4f', '#a3582f', '#7a3f1f', '#525252', '#a3a3a3'];

export const SourceDonut: React.FC<SourceDonutProps> = ({ data, topN = 5, height = 240 }) => {
  if (data.length === 0) {
    return <div className={s['an-donut__empty']}>Sem fontes no período.</div>;
  }
  const sorted = [...data].sort((a, b) => b.sessions - a.sessions);
  const top = sorted.slice(0, topN);
  const restTotal = sorted.slice(topN).reduce((acc, x) => acc + x.sessions, 0);
  const slices = restTotal > 0 ? [...top, { source: 'Outros', sessions: restTotal }] : top;

  return (
    <div className={s['an-donut']} style={{ height }}>
      <ResponsiveContainer width="100%" height="100%">
        <PieChart>
          <Pie data={slices} dataKey="sessions" nameKey="source" cx="50%" cy="50%" innerRadius={50} outerRadius={90} paddingAngle={2}>
            {slices.map((_, i) => <Cell key={i} fill={COLORS[i % COLORS.length]} />)}
          </Pie>
          <Tooltip formatter={(v) => Number(v).toLocaleString('pt-BR')} contentStyle={{ fontSize: '0.8125rem', borderRadius: 6 }} />
        </PieChart>
      </ResponsiveContainer>
    </div>
  );
};
