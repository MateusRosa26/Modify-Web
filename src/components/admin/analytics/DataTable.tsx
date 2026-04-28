import React from 'react';
import s from './DataTable.module.css';

export interface DataTableColumn<T> {
  key: string;
  header: string;
  render: (row: T) => React.ReactNode;
  align?: 'left' | 'right' | 'center';
  width?: string;
}

interface DataTableProps<T> {
  columns: DataTableColumn<T>[];
  rows: T[];
  emptyMessage?: string;
  loading?: boolean;
}

export function DataTable<T extends { id?: string | number }>({
  columns,
  rows,
  emptyMessage = 'Sem dados.',
  loading,
}: DataTableProps<T>): React.ReactElement {
  if (loading) {
    return (
      <div className={s['an-dt__loading']} data-testid="datatable-loading">
        Carregando...
      </div>
    );
  }
  if (rows.length === 0) {
    return <div className={s['an-dt__empty']}>{emptyMessage}</div>;
  }

  return (
    <div className={s['an-dt']}>
      <table className={s['an-dt__table']}>
        <thead>
          <tr>
            {columns.map(c => (
              <th
                key={c.key}
                className={s['an-dt__th']}
                style={{ textAlign: c.align ?? 'left', width: c.width }}
              >
                {c.header}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row, i) => (
            <tr key={row.id ?? i} className={s['an-dt__tr']}>
              {columns.map(c => (
                <td
                  key={c.key}
                  className={s['an-dt__td']}
                  style={{ textAlign: c.align ?? 'left' }}
                >
                  {c.render(row)}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
