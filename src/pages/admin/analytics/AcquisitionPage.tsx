import React from 'react';
import { DataTable, SourceDonut, type DataTableColumn, type SourceSlice } from '@components/admin/analytics';
import { useAcquisitionBreakdown, useAnalyticsFilters, type AcquisitionRow } from '@hooks/admin/analytics';
import s from './AcquisitionPage.module.css';

const columns: DataTableColumn<AcquisitionRow>[] = [
  { key: 'source', header: 'Fonte', render: r => r.source },
  { key: 'medium', header: 'Mídia', render: r => r.medium },
  { key: 'campaign', header: 'Campanha', render: r => r.campaign },
  { key: 'sessions', header: 'Sessões', render: r => r.sessions.toLocaleString('pt-BR'), align: 'right' },
  { key: 'uniqueVisitors', header: 'Visitantes', render: r => r.uniqueVisitors.toLocaleString('pt-BR'), align: 'right' },
  { key: 'bounceRate', header: 'Rejeição', render: r => `${r.bounceRate.toLocaleString('pt-BR', { minimumFractionDigits: 1, maximumFractionDigits: 1 })}%`, align: 'right' },
  { key: 'conversions', header: 'Conversões', render: r => r.conversions.toLocaleString('pt-BR'), align: 'right' },
  { key: 'revenue', header: 'Receita', render: r => r.revenue.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' }), align: 'right' },
  { key: 'cvr', header: 'CVR', render: r => `${r.cvr.toLocaleString('pt-BR', { minimumFractionDigits: 1, maximumFractionDigits: 1 })}%`, align: 'right' },
];

export const AcquisitionPage: React.FC = () => {
  const { filters, setFilters } = useAnalyticsFilters();
  const breakdown = useAcquisitionBreakdown();

  const slices: SourceSlice[] = (breakdown.data ?? []).map(r => ({ source: r.source, sessions: r.sessions }));

  return (
    <div className={s['acq']}>
      <div className={s['acq__toggle']}>
        <span className={s['acq__toggle-label']}>Atribuição:</span>
        <button
          type="button"
          onClick={() => setFilters({ attribution: 'first' })}
          className={`${s['acq__btn']}${filters.attribution === 'first' ? ` ${s['acq__btn--active']}` : ''}`}
        >
          Primeira interação
        </button>
        <button
          type="button"
          onClick={() => setFilters({ attribution: 'last' })}
          className={`${s['acq__btn']}${filters.attribution === 'last' ? ` ${s['acq__btn--active']}` : ''}`}
        >
          Última interação
        </button>
      </div>

      <section>
        <h2 className={s['acq__h2']}>Distribuição de fontes</h2>
        <SourceDonut data={slices} />
      </section>

      <section>
        <h2 className={s['acq__h2']}>Detalhamento por canal</h2>
        <DataTable rows={breakdown.data ?? []} columns={columns} loading={breakdown.isLoading} emptyMessage="Sem dados de aquisição." />
      </section>
    </div>
  );
};
