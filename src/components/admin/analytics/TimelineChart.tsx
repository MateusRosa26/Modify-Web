import React from 'react';
import { ResponsiveContainer, AreaChart, Area, XAxis, YAxis, Tooltip, CartesianGrid } from 'recharts';
import s from './TimelineChart.module.css';

export interface TimelinePoint {
  date: string; // ISO 'YYYY-MM-DD'
  sessions: number;
  uniqueVisitors: number;
}

interface TimelineChartProps {
  data: TimelinePoint[];
  height?: number;
}

const formatXAxis = (iso: string) => {
  const d = new Date(iso);
  return new Intl.DateTimeFormat('pt-BR', { day: '2-digit', month: 'short' }).format(d);
};

export const TimelineChart: React.FC<TimelineChartProps> = ({ data, height = 280 }) => {
  if (data.length === 0) {
    return <div className={s['an-tl__empty']}>Sem dados no período.</div>;
  }
  return (
    <div className={s['an-tl']} style={{ height }}>
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart data={data} margin={{ top: 12, right: 12, left: 0, bottom: 0 }}>
          <defs>
            <linearGradient id="an-tl-grad" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#e6a57e" stopOpacity={0.4} />
              <stop offset="100%" stopColor="#e6a57e" stopOpacity={0} />
            </linearGradient>
          </defs>
          <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" />
          <XAxis dataKey="date" tickFormatter={formatXAxis} tick={{ fontSize: 11, fill: '#737373' }} />
          <YAxis tick={{ fontSize: 11, fill: '#737373' }} allowDecimals={false} />
          <Tooltip
            labelFormatter={(label) => formatXAxis(String(label))}
            formatter={(v) => [Number(v).toLocaleString('pt-BR'), 'Sessões']}
            contentStyle={{ fontSize: '0.8125rem', borderRadius: 6 }}
          />
          <Area type="monotone" dataKey="sessions" stroke="#e6a57e" strokeWidth={2} fill="url(#an-tl-grad)" />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
};
