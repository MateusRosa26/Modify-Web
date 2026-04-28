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
  onRowClick?: (row: T) => void;
}

export function DataTable<T>({
  columns,
  rows,
  emptyMessage = 'Sem dados.',
  loading,
  onRowClick,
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
            <tr
              key={(row as { id?: string | number }).id ?? i}
              className={`${s['an-dt__tr']}${onRowClick ? ` ${s['an-dt__tr--clickable']}` : ''}`}
              onClick={onRowClick ? () => onRowClick(row) : undefined}
            >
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
