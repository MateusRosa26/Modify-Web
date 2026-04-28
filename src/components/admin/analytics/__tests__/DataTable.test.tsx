import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import { DataTable, type DataTableColumn } from '../DataTable';

interface Row { id: number; name: string; views: number; }
const cols: DataTableColumn<Row>[] = [
  { key: 'name', header: 'Página', render: r => r.name },
  { key: 'views', header: 'Views', render: r => r.views.toLocaleString('pt-BR'), align: 'right' },
];

describe('DataTable', () => {
  it('renders headers and rows', () => {
    render(<DataTable rows={[{ id: 1, name: '/home', views: 1234 }]} columns={cols} />);
    expect(screen.getByText('Página')).toBeInTheDocument();
    expect(screen.getByText('/home')).toBeInTheDocument();
    expect(screen.getByText('1.234')).toBeInTheDocument();
  });

  it('shows empty state', () => {
    render(<DataTable rows={[]} columns={cols} emptyMessage="Nada aqui." />);
    expect(screen.getByText('Nada aqui.')).toBeInTheDocument();
  });

  it('shows loading state', () => {
    render(<DataTable rows={[]} columns={cols} loading />);
    expect(screen.getByTestId('datatable-loading')).toBeInTheDocument();
  });
});
