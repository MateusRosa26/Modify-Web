import React from 'react';
import s from './DataTable.module.css';

export type SortDir = 'asc' | 'desc';

export interface DataTableColumn<T> {
  key: string;
  header: string;
  render: (row: T) => React.ReactNode;
  align?: 'left' | 'right' | 'center';
  width?: string;
  sortable?: boolean;
}

interface DataTableProps<T> {
  columns: DataTableColumn<T>[];
  rows: T[];
  emptyMessage?: string;
  loading?: boolean;
  onRowClick?: (row: T) => void;
  sortBy?: string | null;
  sortDir?: SortDir;
  onSortChange?: (key: string, dir: SortDir) => void;
}

export function DataTable<T>({
  columns,
  rows,
  emptyMessage = 'Sem dados.',
  loading,
  onRowClick,
  sortBy,
  sortDir,
  onSortChange,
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

  const handleSort = (key: string) => {
    if (!onSortChange) return;
    const nextDir: SortDir = sortBy === key && sortDir === 'desc' ? 'asc' : 'desc';
    onSortChange(key, nextDir);
  };

  return (
    <div className={s['an-dt']}>
      <table className={s['an-dt__table']}>
        <thead>
          <tr>
            {columns.map(c => {
              const isSortable = c.sortable && !!onSortChange;
              const isActive = isSortable && sortBy === c.key;
              const arrow = isActive ? (sortDir === 'asc' ? ' ↑' : ' ↓') : '';
              return (
                <th
                  key={c.key}
                  className={`${s['an-dt__th']}${isSortable ? ` ${s['an-dt__th--sortable']}` : ''}${isActive ? ` ${s['an-dt__th--active']}` : ''}`}
                  style={{ textAlign: c.align ?? 'left', width: c.width }}
                  onClick={isSortable ? () => handleSort(c.key) : undefined}
                  aria-sort={
                    isActive ? (sortDir === 'asc' ? 'ascending' : 'descending') : undefined
                  }
                >
                  {c.header}
                  {arrow && <span className={s['an-dt__arrow']}>{arrow}</span>}
                </th>
              );
            })}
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
