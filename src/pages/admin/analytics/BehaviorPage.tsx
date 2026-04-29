import React from 'react';
import { DataTable, FunnelChart, type DataTableColumn } from '@components/admin/analytics';
import { usePageBehavior, useFunnel, type TopPage } from '@hooks/admin/analytics';
import { formatPath } from '@utils/analytics-format';
import s from './BehaviorPage.module.css';

const columns: DataTableColumn<TopPage>[] = [
  { key: 'path', header: 'Página', render: r => formatPath(r.pagePath) },
  { key: 'views', header: 'Visualizações', render: r => r.views.toLocaleString('pt-BR'), align: 'right' },
  { key: 'sessions', header: 'Sessões únicas', render: r => r.uniqueSessions.toLocaleString('pt-BR'), align: 'right' },
];

export const BehaviorPage: React.FC = () => {
  const pages = usePageBehavior(20);
  const funnel = useFunnel();

  return (
    <div className={s['beh']}>
      <section>
        <h2 className={s['beh__h2']}>Funil de conversão</h2>
        <p className={s['beh__sub']}>page_view → product_view → cart_add → checkout_start → sale</p>
        <FunnelChart steps={funnel.data ?? []} loading={funnel.isLoading} />
      </section>

      <section>
        <h2 className={s['beh__h2']}>Top 20 páginas</h2>
        <DataTable rows={pages.data ?? []} columns={columns} loading={pages.isLoading} emptyMessage="Sem dados de comportamento." />
      </section>
    </div>
  );
};
