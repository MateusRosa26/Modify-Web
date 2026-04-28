import React from 'react';
import { ResponsiveContainer, AreaChart, Area, XAxis, YAxis, Tooltip, CartesianGrid } from 'recharts';
import { KpiCard } from '@components/admin/analytics';
import { useRealtime, type RealtimeBucket } from '@hooks/admin/analytics';
import s from './RealtimePage.module.css';

const formatHour = (iso: string) => {
  const d = new Date(iso);
  return new Intl.DateTimeFormat('pt-BR', { hour: '2-digit', minute: '2-digit' }).format(d);
};

export const RealtimePage: React.FC = () => {
  const rt = useRealtime();
  const buckets: RealtimeBucket[] = rt.data ?? [];
  const last = buckets[buckets.length - 1];
  const totalLast24h = buckets.reduce((acc, b) => acc + b.sessionsHuman, 0);
  const totalUniques = buckets.reduce((acc, b) => acc + b.uniqueVisitors, 0);
  const totalPageViews = buckets.reduce((acc, b) => acc + b.pageViews, 0);

  return (
    <div className={s['rt']}>
      <section className={s['rt__kpis']}>
        <KpiCard label="Sessões última hora" value={last?.sessionsHuman ?? null} loading={rt.isLoading} />
        <KpiCard label="Sessões últimas 24h" value={totalLast24h} loading={rt.isLoading} />
        <KpiCard label="Visitantes únicos 24h" value={totalUniques} loading={rt.isLoading} />
        <KpiCard label="Page views 24h" value={totalPageViews} loading={rt.isLoading} />
      </section>

      <section>
        <h2 className={s['rt__h2']}>Sparkline 24h (atualiza a cada 30s)</h2>
        <div className={s['rt__chart']}>
          <ResponsiveContainer width="100%" height={240}>
            <AreaChart data={buckets} margin={{ top: 12, right: 12, left: 0, bottom: 0 }}>
              <defs>
                <linearGradient id="rt-grad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#e6a57e" stopOpacity={0.4} />
                  <stop offset="100%" stopColor="#e6a57e" stopOpacity={0} />
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" />
              <XAxis dataKey="hourBucket" tickFormatter={formatHour} tick={{ fontSize: 11, fill: '#737373' }} />
              <YAxis tick={{ fontSize: 11, fill: '#737373' }} allowDecimals={false} />
              <Tooltip
                labelFormatter={(label) => formatHour(String(label))}
                formatter={(v) => [Number(v).toLocaleString('pt-BR'), 'Sessões humanas']}
                contentStyle={{ fontSize: '0.8125rem', borderRadius: 6 }}
              />
              <Area type="monotone" dataKey="sessionsHuman" stroke="#e6a57e" strokeWidth={2} fill="url(#rt-grad)" />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      </section>
    </div>
  );
};
